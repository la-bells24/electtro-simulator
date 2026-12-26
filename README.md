# Spark Lab

[Open the workbench](https://la-bells24.github.io/electtro-simulator/) · [Play Bulb Rescue](https://la-bells24.github.io/electtro-simulator/#bulb-rescue)

Build a circuit, turn the dial, and watch the parts respond. This is a screen-only playground for children. Ask an adult for help with real electronics.

## Try Bulb Rescue

1. Switch on the 12 V supply. A small 6 V bulb and a big 12 V bulb are connected in parallel. The small one pops and turns black. The big one keeps glowing.
2. Tap **Replace** under the burned-out bulb and choose **Set to 6 V**. The old bulb stays dark because its filament broke.
3. Tap **Replace bulb** to fit a new one without moving the wires. Now both bulbs glow at 6 V.

Try the same two **small** bulbs in series at 12 V on the workbench. Each gets 6 V, so both stay lit.

## Explore

- **Workbench** has a 0–48 V DC supply, 16 parts, and room for four parts at a time. Tap parts to add them. Use automatic series or parallel wiring, or join the terminals by hand in **Wire it**.
- Tap the voltage display to use presets and a slider. The orange dial also works with the arrow keys. Tap a part’s name for readings or adjustments. The three meters show readings for the whole circuit and for each part.
- **Bike Lab** lets you add a motor, battery, and controller. Change gears and slopes to see how the speed, torque, and estimated range change.
- **Challenges** offers 13 experiments with hints and stars. Challenge circuits are separate from the main workbench.
- Each of four players can keep eight saved builds, a current workbench, bike settings, and stars in this browser. Nothing is sent to an account. The sound button mutes the speaker, buzzer, horn, siren, and short sound effects.

## Model and limits

The DC solver uses ideal wires, switches, and fixed resistances. It estimates motor speed and light intensity from the terminal voltage. The LED has a forward voltage drop and a built-in resistor. The sound parts have built-in tone generators. These are simplified teaching models.

The 3 V LED, 6 V small bulb, and 12 V big bulb fail immediately above their ratings in this simulation. The burst is a cartoon effect. Real lights do not all fail instantly or explode. A failed light opens its path. The solver then recalculates current in the remaining paths. Lowering the voltage, switching power, and reopening a saved build cannot repair it. Shorts and excess voltage on other devices pause the simulated supply until the fault clears.

Bike Lab estimates acceleration, hill resistance, and battery use. Its readings are for comparing pretend rides.

## Run and test

The site runs directly from static files. Run `npm start` with Python 3 installed, then open <http://127.0.0.1:4173/>.

Run `npm test` with a current Node.js release for the circuit, bike, and challenge checks. With Playwright and Chromium available, run `npm run test:browser` while the local server is running. Set `URL` to run the browser checks against a published page.

GitHub Pages publishes the root of the `main` branch of [la-bells24/electtro-simulator](https://github.com/la-bells24/electtro-simulator).
