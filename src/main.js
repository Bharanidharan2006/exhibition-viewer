import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRButton } from "three/examples/jsm/webxr/VRButton.js";

/* =========================
   SCENE SETUP
========================= */

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf2f2f2);

const collisionRay = new THREE.Raycaster();
const colliders = [];
const slots = {};

const textureLoader = new THREE.TextureLoader();

/* =========================
   COLLISION WALLS
========================= */

function createWall(width, height, depth, x, y, z) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const material = new THREE.MeshBasicMaterial({ visible: false });
  const wall = new THREE.Mesh(geometry, material);
  wall.position.set(x, y, z);
  scene.add(wall);
  colliders.push(wall);
}

const roomWidth = 27.6;
const roomDepth = 20.3;
const wallThickness = 0.5;
const wallHeight = 4.5;

createWall(
  roomWidth,
  wallHeight,
  wallThickness,
  0,
  wallHeight / 2,
  -roomDepth / 2 - wallThickness / 2,
);
createWall(
  roomWidth,
  wallHeight,
  wallThickness,
  0,
  wallHeight / 2,
  roomDepth / 2 + wallThickness / 2,
);
createWall(
  wallThickness,
  wallHeight,
  roomDepth,
  -roomWidth / 2 - wallThickness / 2 - 3.15,
  wallHeight / 2,
  0,
);
createWall(
  wallThickness,
  wallHeight,
  roomDepth,
  roomWidth / 2 + wallThickness / 2 - 3.65,
  wallHeight / 2,
  0,
);
createWall(5, wallHeight, 0.5, -2.72, 2.16, 0.48);
createWall(5, wallHeight, 0.5, 7.15, 2.16, 0.48);
createWall(5, wallHeight, 0.5, -12.8, 2.16, 0.48);

/* =========================
   CAMERA & RENDERER
========================= */

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.xr.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.physicallyCorrectLights = true;
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

/* =========================
   PLAYER RIG
========================= */

const playerRig = new THREE.Object3D();
playerRig.position.set(0, 0, 10);
scene.add(playerRig);
playerRig.add(camera);
camera.position.set(0, 1.6, 0);

/* =========================
   LIGHTING
========================= */

scene.add(new THREE.AmbientLight(0xffffff, 0.6));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
dirLight.position.set(10, 20, 10);
scene.add(dirLight);

/* =========================
   UI ELEMENTS
========================= */

const crosshair = document.getElementById("crosshair");
const interactHint = document.getElementById("interactHint");
const controlsHint = document.getElementById("controlsHint");
const artOverlay = document.getElementById("artOverlay");

// Hide controls hint on first click
document.body.addEventListener(
  "click",
  () => {
    if (controlsHint) controlsHint.style.display = "none";
  },
  { once: true },
);

/* =========================
   POINTER LOCK
========================= */

let pointerLocked = false;

document.body.addEventListener("click", () => {
  if (!renderer.xr.isPresenting && !isOverlayOpen()) {
    document.body.requestPointerLock();
  }
});

document.addEventListener("pointerlockchange", () => {
  pointerLocked = document.pointerLockElement === document.body;
  if (crosshair) crosshair.style.display = pointerLocked ? "flex" : "none";
});

/* =========================
   OVERLAY LOGIC
========================= */

function isOverlayOpen() {
  return !artOverlay.classList.contains("hidden");
}

function showOverlay(data) {
  document.getElementById("artTitle").innerText = data.title || "Untitled";
  document.getElementById("artArtist").innerText =
    data.artist || "Unknown Artist";
  document.getElementById("artDescription").innerText = data.description || "";
  document.getElementById("artPrice").innerText =
    data.price?.toLocaleString("en-IN") || "0";
  document.getElementById("likeCount").innerText = data.likes || 0;
  document.getElementById("artYear").innerText =
    data.year || new Date().getFullYear();
  document.getElementById("artMedium").innerText = data.medium || "Mixed Media";
  document.getElementById("artMediumLabel").innerText = data.medium || "—";
  document.getElementById("artDimensions").innerText = data.dimensions || "—";

  artOverlay.classList.remove("hidden");

  // Release pointer lock so cursor is usable in overlay
  document.exitPointerLock();
}

function hideOverlay() {
  artOverlay.classList.add("hidden");
}

// Close via X button or backdrop
document.getElementById("closeBtn").onclick = hideOverlay;
document.getElementById("closeBackdrop").onclick = hideOverlay;

// Like button
document.getElementById("likeBtn").onclick = function () {
  const slot = currentHoveredSlot;
  if (!slot?.userData?.artData) return;

  slot.userData.artData.likes = (slot.userData.artData.likes || 0) + 1;
  document.getElementById("likeCount").innerText = slot.userData.artData.likes;
  this.classList.toggle("liked", true);
};

// Buy button → checkout
document.getElementById("buyBtn").onclick = () => {
  const data = currentHoveredSlot?.userData?.artData;
  if (!data) return;
  const params = new URLSearchParams({
    title: data.title || "",
    artist: data.artist || "",
    price: data.price || 0,
  });
  window.location.href = `/checkout.html?${params.toString()}`;
};

/* =========================
   CROSSHAIR RAYCASTER
   (center-screen, runs every frame)
========================= */

const centerRay = new THREE.Raycaster();
const CENTER = new THREE.Vector2(0, 0); // always screen center
let currentHoveredSlot = null;
let showingHint = false;

function updateCrosshair() {
  if (!pointerLocked) return;

  centerRay.setFromCamera(CENTER, camera);
  const hits = centerRay.intersectObjects(Object.values(slots));

  if (hits.length > 0 && hits[0].distance < 8) {
    const hit = hits[0].object;
    if (hit.userData.interactive) {
      currentHoveredSlot = hit;
      crosshair.classList.add("on-art");

      if (!showingHint) {
        interactHint.style.display = "flex";
        showingHint = true;
      }
      return;
    }
  }

  // nothing hit
  currentHoveredSlot = null;
  crosshair.classList.remove("on-art");
  if (showingHint) {
    interactHint.style.display = "none";
    showingHint = false;
  }
}

/* =========================
   LOAD GALLERY + DETECT SLOTS
========================= */

const loader = new GLTFLoader();

loader.load("/models/gallery3.glb", (gltf) => {
  gltf.scene.traverse((child) => {
    if (child.isMesh && child.name.startsWith("SLOT_")) {
      slots[child.name] = child;
      child.material = new THREE.MeshStandardMaterial({ color: 0xffffff });
      child.userData.interactive = true;
      child.userData.slotId = child.name;
    }
  });
  scene.add(gltf.scene);

  // Load your first artwork
  loadImageIntoSlot("SLOT_1", "/images/test.png", {
    title: "Golden Horizon",
    artist: "Arjun Raman",
    description:
      "Acrylic on canvas capturing the serenity of dusk over the Western Ghats. The interplay of warm amber and deep indigo evokes a meditation on impermanence.",
    price: 7500,
    likes: 23,
    year: 2023,
    medium: "Acrylic on Canvas",
    dimensions: "60 × 90 cm",
  });
});

/* =========================
   LOAD IMAGE INTO SLOT
========================= */

function loadImageIntoSlot(slotName, imageUrl, metadata) {
  const slot = slots[slotName];
  if (!slot) {
    console.warn("Slot not found:", slotName);
    return;
  }

  textureLoader.load(imageUrl, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;

    slot.material = slot.material.clone();
    slot.material.map = texture;
    slot.material.needsUpdate = true;

    slot.userData.artData = metadata;
    slot.userData.interactive = true;
  });
}

/* =========================
   DESKTOP MOVEMENT
========================= */

let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;

const speed = 1.6;
const direction = new THREE.Vector3();
const velocity = new THREE.Vector3();
let bobTime = 0;
const bobSpeed = 8;
const bobAmount = 0.05;
let pitch = 0;
let yaw = 0;

document.addEventListener("mousemove", (event) => {
  if (pointerLocked && !renderer.xr.isPresenting) {
    yaw -= event.movementX * 0.002;
    pitch -= event.movementY * 0.002;
    pitch = Math.max(-Math.PI / 3, Math.min(Math.PI / 3, pitch));

    playerRig.rotation.y = yaw;
    camera.rotation.x = pitch;
  }
});

document.addEventListener("keydown", (event) => {
  if (isOverlayOpen()) return; // don't move when overlay is open

  switch (event.code) {
    case "KeyW":
      moveForward = true;
      break;
    case "KeyS":
      moveBackward = true;
      break;
    case "KeyA":
      moveLeft = true;
      break;
    case "KeyD":
      moveRight = true;
      break;

    // E key = interact with art
    case "KeyE":
      if (currentHoveredSlot?.userData?.artData) {
        showOverlay(currentHoveredSlot.userData.artData);
      }
      break;

    // Escape = close overlay if open
    case "Escape":
      if (isOverlayOpen()) hideOverlay();
      break;
  }
});

document.addEventListener("keyup", (event) => {
  switch (event.code) {
    case "KeyW":
      moveForward = false;
      break;
    case "KeyS":
      moveBackward = false;
      break;
    case "KeyA":
      moveLeft = false;
      break;
    case "KeyD":
      moveRight = false;
      break;
  }
});

/* =========================
   VR TELEPORT
========================= */

const controller = renderer.xr.getController(0);
scene.add(controller);

const teleportRay = new THREE.Raycaster();
const tempMatrix = new THREE.Matrix4();

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshBasicMaterial({ visible: false }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

controller.addEventListener("selectstart", () => {
  if (!renderer.xr.isPresenting) return;

  tempMatrix.identity().extractRotation(controller.matrixWorld);
  teleportRay.ray.origin.setFromMatrixPosition(controller.matrixWorld);
  teleportRay.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);

  const intersects = teleportRay.intersectObject(floor);
  if (intersects.length > 0) {
    const point = intersects[0].point;
    playerRig.position.set(point.x, 0, point.z);
  }
});

/* =========================
   ANIMATION LOOP
========================= */

const clock = new THREE.Clock();

function animate() {
  const delta = clock.getDelta();

  if (!renderer.xr.isPresenting) {
    // Update crosshair hover detection every frame
    updateCrosshair();

    if (!isOverlayOpen()) {
      direction.z = Number(moveBackward) - Number(moveForward);
      direction.x = Number(moveRight) - Number(moveLeft);
      direction.normalize();

      const moving = moveForward || moveBackward || moveLeft || moveRight;

      velocity.x = direction.x * speed * delta;
      velocity.z = direction.z * speed * delta;

      const moveVector = new THREE.Vector3(velocity.x, 0, velocity.z);
      moveVector.applyAxisAngle(
        new THREE.Vector3(0, 1, 0),
        playerRig.rotation.y,
      );

      if (moveVector.length() > 0) {
        collisionRay.set(playerRig.position, moveVector.clone().normalize());
        const intersects = collisionRay.intersectObjects(colliders);

        if (intersects.length === 0 || intersects[0].distance > 0.6) {
          playerRig.position.add(moveVector);
        }
      }

      if (moving) {
        bobTime += delta * bobSpeed;
        camera.position.y = 1.6 + Math.sin(bobTime) * bobAmount;
      } else {
        bobTime = 0;
        camera.position.y = 1.6;
      }
    }
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

/* =========================
   RESIZE
========================= */

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
