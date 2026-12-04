# Browser acceptance checks

Build the dashboard. Start a second loopback gateway with an unused database path and port. Use fictional events only.

```sh
TRIARCH_DB="$PWD/.triarch/rehearsal.db" PORT=18632 ./scripts/start.sh
```

- Open / in a clean database. Expect dashes, no history and no savings. Open All sensors, navigate by keyboard, press Escape and verify focus returns. Inspect connections with the optional monitor absent.
- Check 320, 390, 768, 980 and 1440 px widths. At /kiosk check the 320 × 240 browser viewport. Confirm a visible SOS action. The physical panel is a separate test.
- Open /?mode=demo. Raise SOS, acknowledge, confirm the simulated room check, resolve, reload and download the report. Inspect ordered timestamps and integrity. Compare the separate device history.
- Raise a local device SOS in this disposable database. Keep a simulation tab open and check its device warning. Resolve in device mode. Never run this check against a deployed service.
- Stop the gateway while the console stays open. Check the snapshot warning and disabled writes. Restart with the same database and key. Verify recovery. Test internet disconnection independently.
- Follow the Energy instructions for a simulated on/off pair. Check coverage and recompute the difference. Reverse the load order to check extra consumption. Inspect an empty period and verify that the comparison is unavailable.

Record which checks actually ran, the commit and the hardware used. Keep generated evidence outside the repository.

## Integration rehearsal · 4 December 2026

Chrome on the development Mac passed the empty device view, sensor inventory, five overview widths, compact 320 × 240 layout, manual drill through signed report download and the engineering simulation entry. An isolated second check exercised keyboard focus return, interrupted station requests and recovery, the device SOS warning during simulation and the simulated on/off comparison against independently calculated Wh. A zero-duration trial correctly withheld the comparison. The console now prompts the operator to wait for covered samples.

A virtual serial pair exercised the actual reader process through advancing frames and disconnect. This rehearsal used software fixtures. Physical hub operation, WAN removal on the target LAN, metering accuracy and the assembled panel remain pending.
