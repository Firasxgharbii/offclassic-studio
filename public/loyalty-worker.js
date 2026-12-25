// Only a static offline notice. Never cache sessions, designs, or API responses.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    url.origin !== self.location.origin ||
    !["/loyalty-studio", "/en/loyalty-studio"].includes(url.pathname)
  )
    return;
  const en = url.pathname.startsWith("/en/");
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          `<!doctype html><html lang="${en ? "en" : "fr"}-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>OffClassic</title><h1>OffClassic</h1><p>${en ? "Offline. Reconnect to access the studio." : "Hors connexion. Reconnectez-vous pour accéder au studio."}</p><a href="${url.pathname}">${en ? "Retry" : "Réessayer"}</a></html>`,
          {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        ),
    ),
  );
});
