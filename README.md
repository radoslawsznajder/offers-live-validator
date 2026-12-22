# Voluum Link Monitor

Cloudflare Worker sprawdzający, czy aktywne oferty Voluum nie prowadzą do martwych linków.

## Co robi

- Autoryzuje się w Voluum API przez access ID i access key.
- Pobiera aktywne oferty z endpointu ustawionego w `VOLUUM_OFFERS_URL`.
- Sprawdza HEAD, a przy 403/405/501 ponawia GET.
- Zapisuje historię w Cloudflare D1.
- Wysyła alert Slack dopiero po dwóch niepowodzeniach z rzędu.
- Wysyła osobne powiadomienie, gdy link wróci do normy.
- Uruchamia się co godzinę przez Cron Trigger.

## Wymagania

- Node.js i Wrangler.
- Konto Cloudflare z Workers i D1.
- Ważne: przed wdrożeniem ustaw właściwy endpoint ofert i mapowanie pól w `src/voluum.js`.

## Pierwsze wdrożenie

```bash
npm install
npx wrangler login
npx wrangler d1 create voluum-link-monitor
```

Skopiuj `database_id` z wyniku polecenia do `wrangler.jsonc`.

Następnie:

```bash
npx wrangler d1 execute voluum-link-monitor --remote --file=./schema.sql
npx wrangler secret put VOLUUM_ACCESS_ID
npx wrangler secret put VOLUUM_ACCESS_KEY
npx wrangler secret put VOLUUM_OFFERS_URL
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put SLACK_WEBHOOK_URL
npx wrangler deploy
```

`VOLUUM_API_BASE` jest opcjonalny i domyślnie wynosi `https://api.voluum.com`.

## Test ręczny

```bash
curl -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  https://voluum-link-monitor.YOUR-SUBDOMAIN.workers.dev/check
```

Health check:

```bash
curl https://voluum-link-monitor.YOUR-SUBDOMAIN.workers.dev/health
```

## Podłączenie endpointu ofert

W `src/voluum.js` zmień:

- `VOLUUM_OFFERS_URL` na właściwy endpoint.
- Mapowanie `id`, `name` i `url` na rzeczywiste nazwy pól.
- Nagłówek autoryzacji, jeśli endpoint wymaga innego niż `cwauth-token`.

Jeśli endpoint dzieli wyniki na strony, dodaj pętlę paginacji w `fetchActiveOffers()`.

## Limit ofert

`MAX_OFFERS_PER_RUN` domyślnie wynosi 50. Zwiększaj ostrożnie, bo każda oferta generuje osobny request wychodzący. Przy dużych accountach użyj kolejek lub Cloudflare Workflows.
