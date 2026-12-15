# field_xfade_snippet.json

Max patch fragment (paste into a Max Audio Effect editor over a blank device: select all, delete, paste).
One device per rack chain. Rack Macro 1 maps to the Macro dial in both; set Side=on in the OUTPUT2 copy.
Controls: Macro 0-127, Side (off=Out1 rises, on=Out2 falls), Law (Linear / EqPower / -4.5dB), Level (start -5 dB).
Gain = law(x) * dB(Level), x = Macro/127 (inverted for Side), 15 ms ramp. Pasting works in Max 9 inside Live 12.4.
Fixed in testing: expr has no if(); Level unit style 4 = dB. NOT yet verified: audio level, rack macro mapping, device UI layout.

## Presentation mode
The snippet only carries boxes and lines, so it cannot set "Open in Presentation" (a patcher attribute). After pasting: deselect all, open the sidebar Inspector, click the patcher-inspector button, tick View > Open in Presentation, then save. Toggling presentation view (cmd+alt+e) alone is not saved.
