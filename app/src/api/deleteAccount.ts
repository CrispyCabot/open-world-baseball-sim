/** Asks the API to delete the signed-in player's account from every app; throws the API's message on failure. */
export async function deleteAccount(apiUrl: string, accessToken: string): Promise<void> {
  const response = await fetch(`${apiUrl}/account`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } });
  if (response.ok) return;
  const json = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  throw new Error(json?.error?.message ?? "Your account couldn't be deleted right now. Try again in a few minutes.");
}
