
import { db, derivOAuthTokensTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { encryptCredential, decryptCredential } from "../auth/credential-crypto";

export interface DerivOAuthToken {
    accessToken: string;
    expiresAt: Date;
}

export async function saveDerivOAuthToken(
    userId: string,
    accessToken: string,
    expiresInSeconds: number,
): Promise<void> {
    if (!userId || !accessToken) {
        throw new Error("User ID and OAuth access token are required.");
    }

    if (
        !Number.isFinite(expiresInSeconds) ||
        expiresInSeconds <= 0
    ) {
        throw new Error("A valid OAuth token expiry is required.");
    }

    const now = new Date();
    const expiresAt = new Date(
        now.getTime() + expiresInSeconds * 1000,
    );

    const accessTokenEncrypted = encryptCredential(accessToken);

    await db
        .insert(derivOAuthTokensTable)
        .values({
            userId,
            accessTokenEncrypted,
            expiresAt,
            updatedAt: now,
        })
        .onConflictDoUpdate({
            target: derivOAuthTokensTable.userId,
            set: {
                accessTokenEncrypted,
                expiresAt,
                updatedAt: now,
            },
        });
}

export async function getDerivOAuthToken(
    userId: string,
): Promise<DerivOAuthToken | null> {
    const [row] = await db
        .select({
            accessTokenEncrypted:
                derivOAuthTokensTable.accessTokenEncrypted,
            expiresAt: derivOAuthTokensTable.expiresAt,
        })
        .from(derivOAuthTokensTable)
        .where(eq(derivOAuthTokensTable.userId, userId))
        .limit(1);

    if (!row) {
        return null;
    }

    if (row.expiresAt.getTime() <= Date.now()) {
        return null;
    }

    return {
        accessToken: decryptCredential(row.accessTokenEncrypted),
        expiresAt: row.expiresAt,
    };
}

export async function deleteDerivOAuthToken(
    userId: string,
): Promise<void> {
    await db
        .delete(derivOAuthTokensTable)
        .where(eq(derivOAuthTokensTable.userId, userId));
}
