# Spark Lab

[Open the workbench](https://la-bells24.github.io/electtro-simulator/) · [Fix a flickering bulb](https://la-bells24.github.io/electtro-simulator/#loose-wire) · [Play Wire Detective](https://la-bells24.github.io/electtro-simulator/#detective) · [Play Bulb Rescue](https://la-bells24.github.io/electtro-simulator/#bulb-rescue)

Build a circuit, turn the dial, and watch the parts respond. This is a screen-only playground for children. Ask an adult for help with real electronics.

## Find a loose connection

1. Tap **Try it** under the starter circuit. The loose wire feeds the big bulb. Watch the bulb change while the desk fan keeps spinning.
2. Drag the wire left inside the picture of the screw. The green line shows the current. The meter also shows how much voltage is lost and how much power becomes heat in the wire.
3. Leave the wire halfway out. Tap **Wiggle** to make or break contact for a moment. Push the wire back in or tap **Tighten**. The lamp now draws a steady 0.5 A.
4. On the workbench, tap the supply’s blue terminal and choose **Unplug**. Both parts stop because they share this wire. Tap **Plug in** to restore the path.

Tap **Cable** to change the metal, length and thickness, or break the wire and fit a replacement. Try [the slow motor](https://la-bells24.github.io/electtro-simulator/#long-cable) to see the effect of a long cable.

## Use the multimeter

Tap the yellow meter on the workbench. Tap two metal dots to place the red and black probes, or tap a wire to test both ends.

1. **DC V** shows the voltage at the red probe minus the voltage at the black probe. **Swap** reverses the sign. Try [measuring one bulb](https://la-bells24.github.io/electtro-simulator/#voltmeter) in a pair.
2. **Ω** checks resistance with the supply switched off. A path of 2 Ω or less lights the meter and makes a short beep when sound is on. **OL** means there is no conducting path at the meter’s test voltage. Connected parts can give current another route, so the reading includes every path between the probes.
3. In **Wire Detective**, a wire looks fine on the outside but has a hidden break. Test the three wires, inspect the one that reads OL, fit its replacement and turn the power on. The break moves when you play again.

## Try Bulb Rescue

1. Switch on the 12 V supply. A small 6 V bulb and a big 12 V bulb are connected in parallel. The small one pops and turns black. The big one keeps glowing.
2. Tap **Replace** under the burned-out bulb and choose **Set to 6 V**. The old bulb stays dark because its filament broke.
3. Tap **Replace bulb** to fit a new one without moving the wires. Now both bulbs glow at 6 V.

Try the same two **small** bulbs in series at 12 V on the workbench. Each gets 6 V, so both stay lit.

## Explore

- **Workbench** has a 0–48 V DC supply, 16 parts, and room for four parts at a time. Tap parts to add them. Use automatic series or parallel wiring, or join the terminals by hand in **Wire it**.
- Tap the voltage display to use presets and a slider. The orange dial also works with the arrow keys. Tap a part’s name for readings or adjustments. The three meters show readings for the whole circuit and for each part.
- **Bike Lab** lets you add a motor, battery, and controller. Change gears and slopes to see how the speed, torque, and estimated range change.
- **Challenges** offers 18 experiments with hints and stars. Challenge circuits are separate from the main workbench.
- Each of four players can keep eight saved builds, a current workbench, bike settings, and stars in this browser. Nothing is sent to an account. The sound button mutes the speaker, buzzer, horn, siren, and short sound effects.

## Model and limits

The DC solver uses nodal analysis with fixed load resistances, ideal closed switches and short lab wires. A copper or aluminum cable adds resistance according to its resistivity, length and cross-sectional area. The solver includes wire and contact losses in the supply total. In parallel, a loose branch affects that branch while a poor shared connection affects the whole circuit.

Loose contacts alternate between several resistances and open gaps. The pattern and the response to dragging are illustrative. The heat reading is electrical power dissipated in watts. The simulation does not predict temperature or safe wire ratings. The continuity meter uses a simulated 0.2 V test source with the supply disconnected.

Motor speed and light intensity are estimated from terminal voltage. The LED has a forward voltage drop and a built-in resistor. The sound parts have built-in tone generators. These are simplified teaching models.

The 3 V LED, 6 V small bulb, and 12 V big bulb fail immediately above their ratings in this simulation. The burst is a cartoon effect. Real lights do not all fail instantly or explode. A failed light opens its path. The solver then recalculates current in the remaining paths. Lowering the voltage, switching power, and reopening a saved build cannot repair it. Shorts and excess voltage on other devices pause the simulated supply until the fault clears.

Bike Lab estimates acceleration, hill resistance, and battery use. Its readings are for comparing pretend rides.

## Run and test

The site runs directly from static files. Run `npm start` with Python 3 installed, then open <http://127.0.0.1:4173/>.

Run `npm test` with a current Node.js release for the circuit, bike, and challenge checks. With Playwright and Chromium available, run `npm run test:browser` while the local server is running. Set `URL` to run the browser checks against a published page.

GitHub Pages publishes the root of the `main` branch of [la-bells24/electtro-simulator](https://github.com/la-bells24/electtro-simulator).
