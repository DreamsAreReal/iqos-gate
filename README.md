# iqos-gate

Chrome page that keeps an IQOS ILUMA i ONE locked and unlocks it only after a challenge. Talks to the device over WebHID; the protocol is the same as in [go-iqos](https://github.com/DreamsAreReal/go-iqos) and `web/protocol.js` mirrors it.

```sh
go run .          # then open http://127.0.0.1:8766 in Chrome or Edge
node --test web/  # protocol and gate-rule tests
```

- Pair once with "Подключить IQOS"; afterwards the page reattaches on plug-in.
- Locks the device on connect (can be turned off in settings).
- Counts sticks per day from the device counter; the first reading of a day is the baseline, so sticks smoked while unplugged are attributed to the day of the next reading.
- "Хочу покурить" shows an arithmetic challenge. Below half of the daily limit: addition, no wait. Up to the limit: multiplication and a 60 s wait. Over the limit: harder task and a 10 min wait.
- "Ухожу": one click and the usual challenge unlock the device for time away from the Mac. The allowance is what is left of the daily limit. On the next plug-in the page compares the stick counter with it; every stick over it adds 5 minutes to the next unlock wait.
- "Разблокировать без задания" in settings is an emergency unlock so the device is never stuck locked.

Settings and per-day baselines live in the browser's `localStorage`.

Safari and iPhone are not supported: no WebHID.
