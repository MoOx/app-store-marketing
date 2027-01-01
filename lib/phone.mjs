/**
 * The phone of a shot, in three dimensions. Runs in the page, not in Node.
 *
 * It is told everything by `window.PHONE` (see `phone()` in compose.cjs) and
 * draws once, inside the load event: a headless Chromium takes its picture
 * right after it. Lengths are in units of 100 pixels of the capture.
 */
import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const radians = (turn) => turn.map((degrees) => (degrees * Math.PI) / 180);

/** A rounded rectangle around the origin. */
function rounded(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2 - r;
  const y = h / 2 - r;
  s.absarc(x, -y, r, -Math.PI / 2, 0);
  s.absarc(x, y, r, 0, Math.PI / 2);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** A shape given its depth. Its edge is rounded inwards: the outline is the one drawn. */
function solid(shape, depth, edge, material) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * edge,
    bevelThickness: edge,
    bevelSize: edge,
    bevelOffset: -edge,
    bevelSegments: 12,
    curveSegments: 48,
  });
  geometry.translate(0, 0, edge - depth / 2);
  return new THREE.Mesh(toCreasedNormals(geometry, 0.5), material);
}

/**
 * A picture as it is: no light, no tone mapping, no colour conversion. What the
 * app shows on a capture and what its icon looks like are not ours to shade.
 */
function picture(renderer, canvas, { shade = 1, paint = null, order = 0 } = {}) {
  const map = new THREE.CanvasTexture(canvas);
  map.premultiplyAlpha = true;
  map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      shade: { value: shade },
      // A colour instead of the picture's own, as written: not converted either.
      paint: { value: new THREE.Color().setStyle(paint ?? "#000000", THREE.LinearSRGBColorSpace) },
      painted: { value: paint ? 1 : 0 },
    },
    vertexShader: `varying vec2 at;
      void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float shade, painted; uniform vec3 paint; varying vec2 at;
      void main() { vec4 c = texture2D(map, at); gl_FragColor = vec4(mix(c.rgb * shade, paint * c.a, painted), c.a); }`,
    transparent: order > 0,
    depthWrite: order === 0,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

function canvasOf(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  draw(canvas.getContext("2d"));
  return canvas;
}

/** What is lit in the metal and the glass: a dark room with long soft boxes. */
function studio(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x1b1b24);
  const light = (w, h, at, power) => {
    const color = new THREE.Color(0xffffff).multiplyScalar(power);
    const box = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    box.position.set(...at);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  light(5, 26, [-16, 3, 7], 9);
  light(3, 26, [17, 0, 3], 7);
  light(22, 6, [0, 18, 4], 7);
  light(16, 4, [0, -18, 6], 2);
  light(9, 9, [-7, 9, 20], 2.5);
  // Behind the phone, on both sides: what the edge of a turned phone reflects.
  for (const side of [-1, 1]) {
    light(14, 40, [side * 15, 0, -13], 1.25);
    light(2.2, 40, [side * 17, 2, -7], 6);
  }
  return new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture;
}

/** The capture, with what the hardware puts on it: the cutout, at #000000. */
function screenCanvas({ w, h, cutout, wipe }, screens) {
  return canvasOf(w, h, (c) => {
    screens.forEach((image, i) => {
      // A second capture is the before and after: same frame, one line between.
      const from = i === 0 || wipe == null ? 0 : wipe * w;
      c.save();
      c.beginPath();
      c.rect(from, 0, w - from, h);
      c.clip();
      c.drawImage(image, 0, 0, w, h);
      c.restore();
    });
    if (wipe != null && screens.length > 1) {
      c.fillStyle = "rgba(255,255,255,0.85)";
      c.fillRect(wipe * w, 0, 5, h);
    }
    if (cutout.shape !== "none") {
      c.fillStyle = "#000000";
      c.beginPath();
      c.roundRect(cutout.x * w - cutout.w / 2, cutout.y, cutout.w, cutout.h, cutout.r);
      c.fill();
    }
  });
}

/** The shadows of the layers on the glass, softer and further the higher they are. */
function shadowCanvas({ w, h }, layers, images) {
  const k = 0.5;
  return canvasOf(w * k, h * k, (c) => {
    layers.forEach((layer, i) => {
      if (layer.shadow === 0) return;
      const image = images[i];
      const width = layer.width * w * k;
      const height = (width * image.naturalHeight) / image.naturalWidth;
      const lift = layer.lift * w * k;
      const away = 20000;
      c.save();
      c.shadowColor = `rgba(0,0,0,${layer.shadow})`;
      c.shadowBlur = lift * 0.7 + 8;
      // The picture itself is drawn out of sight: only its shadow is wanted.
      c.shadowOffsetX = away + lift * 0.18;
      c.shadowOffsetY = lift * 0.5;
      c.drawImage(image, layer.at[0] * w * k - width / 2 - away, layer.at[1] * h * k - height / 2, width, height);
      c.restore();
    });
  });
}

function draw() {
  const spec = window.PHONE;
  const target = document.querySelector("canvas.phone3d");
  const place = document.querySelector(".phone").getBoundingClientRect();
  const all = (name) => [...document.querySelectorAll(`img.${name}`)];
  const [W, H] = [target.width, target.height];

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2);
  renderer.setSize(W, H);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);

  const u = (pixels) => pixels / 100;
  const { rim, border, thickness, metal: finish, buttons } = spec.body;
  const [sw, sh, sr] = [spec.w, spec.h, spec.radius].map(u);
  const around = u(rim + border);
  const [bw, bh, bd] = [sw + 2 * around, sh + 2 * around, u(thickness)];

  const phone = new THREE.Group();
  scene.add(phone);
  const metal = new THREE.MeshPhysicalMaterial({ color: finish, metalness: 1, roughness: 0.27 });
  phone.add(solid(rounded(bw, bh, sr + around), bd, 0.2, metal));
  for (const { side, y, length } of buttons) {
    const button = solid(rounded(0.52, u(length), 0.26), 0.34, 0.07, metal);
    button.rotation.y = Math.PI / 2;
    button.position.set((side === "left" ? -1 : 1) * (bw / 2 - 0.02), sh / 2 - u(y + length / 2), 0);
    phone.add(button);
  }
  const black = new THREE.MeshPhysicalMaterial({ color: 0x07070a, roughness: 0.16, clearcoat: 1 });
  const glass = solid(rounded(bw - 2 * u(rim), bh - 2 * u(rim), sr + u(border)), 0.2, 0.07, black);
  glass.position.z = bd / 2 - 0.04;
  phone.add(glass);

  // Clear of the glass by more than the depth buffer can mistake for nothing.
  const front = bd / 2 + 0.08;
  const sheet = (material, z, order) => {
    const geometry = new THREE.ShapeGeometry(rounded(sw, sh, sr), 48);
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) {
      uv.setXY(i, position.getX(i) / sw + 0.5, position.getY(i) / sh + 0.5);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = front + z;
    mesh.renderOrder = order;
    phone.add(mesh);
  };
  sheet(picture(renderer, screenCanvas(spec, all("screen"))), 0, 0);
  // The reflection of the studio, added over the capture and kept faint.
  // Its strength only counts on a material that holds the room itself, and a
  // phone lying down reflects a lot more of it than one that stands.
  const sheen = new THREE.MeshPhysicalMaterial({
    color: 0,
    roughness: 0.08,
    envMap: scene.environment,
    envMapIntensity: 0.05,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  sheet(sheen, 0.02, 1);

  phone.rotation.set(...radians(spec.turn));
  const fov = 26;
  const perUnit = place.width / bw;
  const camera = new THREE.PerspectiveCamera(fov, W / H, 1, 400);
  camera.position.z = H / perUnit / 2 / Math.tan((fov * Math.PI) / 360);
  // Off centre by moving the film, not the eye: the perspective stays the phone's own.
  const [x, y] = [place.x + place.width / 2, place.y + place.height / 2];
  camera.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H);

  // --- the layers: pictures of the app, above the glass and in its perspective
  const images = all("layer");
  if (images.length > 0) {
    sheet(picture(renderer, shadowCanvas(spec, spec.layers, images), { order: 2 }), 0.03, 2);
    phone.updateMatrixWorld();
    const eye = phone.worldToLocal(camera.position.clone());
    spec.layers.forEach((layer, i) => {
      const image = images[i];
      const width = layer.width * sw;
      const height = (width * image.naturalHeight) / image.naturalWidth;
      const px = Math.min(2048, Math.ceil(width * perUnit * 2.5));
      const canvas = canvasOf(px, (px * height) / width, (c) =>
        c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height),
      );
      const group = new THREE.Group();
      group.position.set((layer.at[0] - 0.5) * sw, (0.5 - layer.at[1]) * sh, front + 0.05 + layer.lift * sw);
      // Parallel to the glass, then brought back towards the eye by a few
      // degrees at most, then turned by what it asks for itself.
      const normal = new THREE.Vector3(0, 0, 1);
      const towards = new THREE.Quaternion().setFromUnitVectors(
        normal,
        eye.clone().sub(group.position).normalize(),
      );
      const whole = new THREE.Quaternion().angleTo(towards);
      const part = whole > 0 ? Math.min(1, (layer.face * Math.PI) / 180 / whole) : 0;
      group.quaternion.identity().slerp(towards, part);
      group.quaternion.multiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...radians(layer.turn))),
      );
      // Its thickness is the same picture, darker or in the colour of its
      // edge, many times underneath.
      const plane = new THREE.PlaneGeometry(width, height);
      const deep = layer.thickness * sw;
      const slices = deep > 0 ? Math.ceil(deep * perUnit) : 0;
      const side = picture(renderer, canvas, { shade: 0.74, paint: layer.edge, order: 3 });
      for (let s = slices; s >= 0; s -= 1) {
        const mesh = new THREE.Mesh(plane, s === 0 ? picture(renderer, canvas, { order: 3 }) : side);
        mesh.position.z = slices > 0 ? (-deep * s) / slices : 0;
        mesh.renderOrder = 3 + i + (slices - s) / (slices + 1);
        group.add(mesh);
      }
      phone.add(group);
    });
  }

  renderer.render(scene, camera);
  const c = target.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.drawImage(renderer.domElement, 0, 0, W, H);
  // The preview shows every shot at once, and a browser only keeps a few of these.
  renderer.dispose();
  renderer.forceContextLoss();
  // `render` waits for this line: a phone that could not be drawn is an error.
  console.log("phone drawn");
}

window.addEventListener("load", draw);
