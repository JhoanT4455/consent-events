# consent-events

[![test](https://github.com/JhoanT4455/consent-events/actions/workflows/test.yml/badge.svg)](https://github.com/JhoanT4455/consent-events/actions/workflows/test.yml)

Shop events that are complete, allowed and counted once. For GA4, a dataLayer or your own server.

```bash
npm install github:JhoanT4455/consent-events
```

```js
import { createTracker } from 'consent-events';

const tracker = createTracker({
  send: (name, data) => window.dataLayer.push({ event: name, ecommerce: data }),
  onReject: (name, reason) => console.warn(name, reason),
});

tracker.track('purchase', { transaction_id: '1001', currency: 'EUR', value: 49, items });
banner.onAnswer = (allowed) => tracker.setConsent(allowed);
```

| Problem in real shops | What happens here |
|---|---|
| Events leave before the visitor answers | They wait in memory. A no deletes them |
| The thank you page is loaded twice | One order counts once |
| The currency is missing and the report is wrong | The event is rejected with the reason |
| An email address travels in the page URL | The event is rejected |
| A typo creates a new event | Unknown names are rejected |

## Limits

- Whether events may wait before the answer is a legal question for each country. To be stricter, call `track` only after a yes.
- The list of sent orders lives in memory. To survive a reload, pass your own `seen` set, and create it only after a yes.
- It finds email addresses and common field names. It does not find every kind of personal data.
- This is code and not legal advice.

No dependencies. Run the tests with `npm test`.
