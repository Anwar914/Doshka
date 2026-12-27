three.bundle.js: three.js 0.170.0 (MIT) + OrbitControls + RoomEnvironment, exposed as `window.THREE`.
Rebuild: `npm i three@0.170.0 esbuild`, entry file:

    export * from 'three';
    export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
    export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

`npx esbuild entry.js --bundle --minify --format=iife --global-name=THREE --legal-comments=inline --outfile=three.bundle.js`
