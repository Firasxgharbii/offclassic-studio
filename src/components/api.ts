export async function send(data: object) {
  const response = await fetch("/api/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw Error(String(response.status));
  return response.json() as Promise<{ id?: string }>;
}
export function notice(error: unknown, en: boolean) {
  const code = error instanceof Error ? error.message : "";
  const messages: Record<string, string[]> = {
    "400": [
      "Vérifiez les champs et les quantités.",
      "Check fields and quantities.",
    ],
    "401": [
      "Connexion requise ou identifiants incorrects.",
      "Sign in or check your credentials.",
    ],
    "403": ["Accès refusé.", "Access denied."],
    "409": [
      "Opération impossible. Vérifiez le compte, les produits ou le solde.",
      "Unable to save. Check account, products or balance.",
    ],
    "429": [
      "Trop de demandes. Réessayez dans une minute.",
      "Too many requests. Retry in a minute.",
    ],
  };
  return (
    messages[code]?.[+en] ??
    (en
      ? "Service unavailable. Nothing confirmed."
      : "Service indisponible. Aucune confirmation.")
  );
}
