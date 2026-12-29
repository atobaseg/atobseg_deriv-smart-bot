
import {
  Router,
  type IRouter,
  type Request,
  type Response,
} from "express";

import {
  ListMarketsResponse,
  GetEngineStatusResponse,
  UpdateEngineConfigBody,
  UpdateEngineConfigResponse,
  StartEngineResponse,
  PauseEngineResponse,
  StopEngineResponse,
} from "@workspace/api-zod";

import { engineManager } from "../lib/deriv/engine-manager";
import type { DerivCredentials } from "../lib/deriv/deriv-client";
import { getDerivOAuthToken } from "../lib/deriv/deriv-oauth-tokens";
import { requireAuth, type AuthenticatedRequest } from "../lib/auth/require-auth";
import { MARKETS } from "../lib/deriv/markets";
import { EngineUserError } from "../lib/deriv/types";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function getMarketsResponse() {
  return Object.values(MARKETS).map((market) => ({
    symbol: market.symbol,
    label: market.displayName,
  }));
}

async function getUserEngine(req: Request) {
  const userId = (req as AuthenticatedRequest).user.id;

  const oauthToken = await getDerivOAuthToken(userId);

  if (!oauthToken) {
    throw new EngineUserError(
      "Your Deriv account is not connected or your OAuth session has expired. Please connect Deriv again.",
      401,
    );
  }

  const appId = process.env.DERIV_OAUTH_CLIENT_ID;

  if (!appId) {
    throw new EngineUserError(
      "Deriv OAuth App ID is not configured on the server.",
      500,
    );
  }

  const credentials: DerivCredentials = {
    appId,
    accessToken: oauthToken.accessToken,
  };

  return engineManager.getOrCreate(
    userId,
    credentials,
  );
}

function handleRouteError(
  err: unknown,
  res: Response,
  message: string,
): void {
  if (err instanceof EngineUserError) {
    res.status(err.status).json({
      error: err.message,
    });
    return;
  }

  logger.error(
    { err },
    message,
  );

  res.status(500).json({
    error: "An unexpected server error occurred.",
  });
}

// Public market information

router.get(
  "/engine/markets",
  (_req: Request, res: Response): void => {
    res.json(
      ListMarketsResponse.parse(
        getMarketsResponse(),
      ),
    );
  },
);

router.get(
  "/markets",
  (_req: Request, res: Response): void => {
    res.json(
      ListMarketsResponse.parse(
        getMarketsResponse(),
      ),
    );
  },
);

// Engine status

router.get(
  "/engine/status",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const engine = await getUserEngine(req);

      res.json(
        GetEngineStatusResponse.parse(
          engine.getStatus(),
        ),
      );
    } catch (err) {
      handleRouteError(
        err,
        res,
        "Unable to retrieve engine status",
      );
    }
  },
);

// Update engine configuration

router.patch(
  "/engine/config",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    const parsed = UpdateEngineConfigBody.safeParse(
      req.body,
    );

    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.message,
      });
      return;
    }

    try {
      const engine = await getUserEngine(req);

      const status = engine.updateConfig(
        parsed.data,
      );

      res.json(
        UpdateEngineConfigResponse.parse(status),
      );
    } catch (err) {
      handleRouteError(
        err,
        res,
        "Unable to update engine configuration",
      );
    }
  },
);

// Start engine

router.post(
  "/engine/start",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const engine = await getUserEngine(req);

      const status = await engine.start();

      res.json(
        StartEngineResponse.parse(status),
      );
    } catch (err) {
      if (err instanceof EngineUserError) {
        logger.warn(
          { err },
          "Engine start rejected",
        );
      }

      handleRouteError(
        err,
        res,
        "Unable to start engine",
      );
    }
  },
);

// Pause engine

router.post(
  "/engine/pause",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const engine = await getUserEngine(req);

      const status = await engine.pause();

      res.json(
        PauseEngineResponse.parse(status),
      );
    } catch (err) {
      handleRouteError(
        err,
        res,
        "Unable to pause engine",
      );
    }
  },
);

// Stop engine

router.post(
  "/engine/stop",
  requireAuth,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const engine = await getUserEngine(req);

      const status = await engine.stop();

      res.json(
        StopEngineResponse.parse(status),
      );
    } catch (err) {
      handleRouteError(
        err,
        res,
        "Unable to stop engine",
      );
    }
  },
);

export default router;
