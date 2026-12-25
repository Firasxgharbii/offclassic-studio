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
    "402":["Abonnement inactif ou limite atteinte.","Inactive subscription or limit reached."],
    "403": ["Accès refusé.", "Access denied."],
    "409": [
      "Conflit. Actualisez la page et vérifiez les montants, le compte et la disponibilité.",
      "Conflict. Refresh the page and check amounts, account and availability.",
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
