# Pickup Farm
A low-poly forklift game you can play in your browser. [Play Pickup Farm](https://industryleadingdynamics-ship-it.github.io/pickup-farm/).

Unload three mixed stacks into any open bay. There is no timer, prescribed sorting, or penalty. Line up the forks, stop, and lift the top pallet. Lower the forks while stopped to set it down. You can stack pallets again or park them on clear ground.

- **W** accelerates. **S** brakes; hold it after stopping to reverse.
- **A/D** steer. **E/Q** raise and lower the forks. **C/Z** tilt. **Space** holds the truck stopped.
- **USB controls** supports separate throttle and brake pedals, steering, and positional lift/tilt levers via the browser Gamepad API. Device support varies; calibration is stored locally and is not sent anywhere.
- The yard can also be explored with orbit/zoom and day/night controls.

A static CR Industries demo. The renderer uses WebGL 2 with a Canvas fallback. It loads its GLBs locally from the same site and uses no third-party scripts, analytics, accounts, or backend. Start a local static server in this folder to run a checkout.
