// ========================================
// IMPORTS
// ========================================
// Import Three.js library for 3D rendering para dun sa 3D graphics 
import * as THREE from "three";
// Import GLTF loader to load 3D models 
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
// Import camera controls for user interaction
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
// Import VRM plugin to handle VRM avatar format 
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

// ========================================
// GLOBAL VARIABLES
// ========================================
// Scene variables 
let scene, camera, renderer, controls;
let currentVRM = null; // Currently loaded VRM model
let clock = new THREE.Clock(); // Timer for animations 
let ambientLight, directionalLight; // Lighting
let gridHelper; // Floor grid 

// Animation state variables - 
let isWalking = false;
let walkTime = 0; // walk cycle
let initialBonePositions = {}; 

// ========================================
// INITIALIZATION
// ========================================
/**
 * Initialize the 3D scene, camera, renderer, and lights
 * 
 */
function init() {
  const container = document.getElementById("canvas-container");

  // CREATE SCENE
  // The scene is like a stage where all 3D objects are placed - parang stage sa concert ganon
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x212121); 

  // CREATE CAMERA
  // PerspectiveCamera(fov, aspect, near, far) -
  // - fov: Field of view (45 degrees) - parang angle ng tingin mo
  // - near/far: Visible distance range - kung gaano kalayo makikita
  camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 1.4, 2); 

  // CREATE RENDERER
  // WebGLRenderer renders the 3D scene to the canvas - yung nagda-draw ng lahat sa screen
  renderer = new THREE.WebGLRenderer({
    antialias: true, // para d pixalated
    preserveDrawingBuffer: true, // Needed for screenshots 
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio); 
  renderer.outputEncoding = THREE.sRGBEncoding; // Correct color display -
  container.appendChild(renderer.domElement);

  // ADD LIGHTS
  
  ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  
  directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 1, 1); 
  scene.add(directionalLight);

  // ADD GRID HELPER
  gridHelper = new THREE.GridHelper(10, 10);
  scene.add(gridHelper);

  // SETUP CAMERA CONTROLS
  // para pwede mo i-move around yung view
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.2, 0); // - tingnan dun sa chest area
  controls.enableDamping = true; // Smooth camera movement 
  controls.dampingFactor = 0.05;
  controls.update();


  // When window size changes
  window.addEventListener("resize", onWindowResize);

  // START ANIMATION LOOP
  animate();


  updateStatus("Ready! Load a VRM model to begin.", "success");
}

/**
 * Handle window resize events
 * pag nag-resize ka ng browser window
 */
function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix(); 
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ========================================
// ANIMATION LOOP
// ========================================
/**
 * Main animation loop runs every frame (60 times per second)
 * This is where all animations and updates happen - dito nangyayari lahat 
 */
function animate() {
  requestAnimationFrame(animate); 

  const deltaTime = clock.getDelta();

  //i-update yung smooth na pag-move ng camera
  controls.update();

  // Update walk animation if active 
  if (currentVRM && isWalking) {
    walkTime += deltaTime; // Advance animation time
    animateWalk(); // Apply walk animation to bones 
  }

  // Update VRM model (applies blend shapes, physics, etc.) - i-update lahat ng VRM stuff
  if (currentVRM) {
    currentVRM.update(deltaTime);
  }

  // Render the scene from camera's perspective 
  renderer.render(scene, camera);
}

// ========================================
// WALK ANIMATION
// ========================================
/**
 * Animate the VRM character to walk in place
 * This function manipulates bone rotations to create natural walking motion
 */
function animateWalk() {
  // Get bone references from VRM yung mga buto ng katawan
  const hips = currentVRM.humanoid.getNormalizedBoneNode("hips");
  const leftUpperLeg = currentVRM.humanoid.getNormalizedBoneNode("leftUpperLeg");
  const rightUpperLeg = currentVRM.humanoid.getNormalizedBoneNode("rightUpperLeg");
  const leftLowerLeg = currentVRM.humanoid.getNormalizedBoneNode("leftLowerLeg");
  const rightLowerLeg = currentVRM.humanoid.getNormalizedBoneNode("rightLowerLeg");
  const leftUpperArm = currentVRM.humanoid.getNormalizedBoneNode("leftUpperArm");
  const rightUpperArm = currentVRM.humanoid.getNormalizedBoneNode("rightUpperArm");
  const spine = currentVRM.humanoid.getNormalizedBoneNode("spine");

  
  const walkSpeed = 2.5; // pag mas mababa, mas bagal maglakad
  const cycle = walkTime * walkSpeed; // saan na tayo sa cycle

  // SAVE INITIAL HIP HEIGHT
  // Store original hip position so we can return to it original height ng balakang
  if (hips && !initialBonePositions.hipsY) {
    initialBonePositions.hipsY = hips.position.y;
  }

  // BODY BOB (UP AND DOWN MOVEMENT)
  // bounce
  if (hips) {
    const bobAmount = 0.03; 

    // Math.sin creates smooth wave, Math.abs makes it always positive (up only)
    // Multiply by 2 to bob twice per step cycle (once per leg)
    // a
    hips.position.y = initialBonePositions.hipsY + Math.abs(Math.sin(cycle * 2)) * bobAmount;
  }

  
  //yung konting sway sa katawan
  if (spine) {
    // Math.sin creates smooth oscillation between -1 and 1 - smooth na kaliwa-kanan
    spine.rotation.y = Math.sin(cycle) * 0.015; // Small angle = subtle sway - konti lang, para natural
  }

  // LEFT LEG SWING
  // yung left leg, swing forward and back
  if (leftUpperLeg) {
    // rotation.x = rotation around horizontal axis (forward/back) - paharap at palikod yung galaw
    // Math.sin(cycle) creates smooth wave: +0.5 (forward) to -0.5 (back) - smooth na swing
    leftUpperLeg.rotation.x = Math.sin(cycle) * 0.5;
  }

  // RIGHT LEG SWING
  // Opposite phase of left leg (add PI to shift wave by 180 degrees) - kabaligtaran ng left, kasi nga alternate
  if (rightUpperLeg) {
    rightUpperLeg.rotation.x = Math.sin(cycle + Math.PI) * 0.5;
  }

  // LEFT KNEE BEND
  // Knee only bends when leg is behind body (lifting foot) - yung tuhod, bend lang pag nasa likod yung paa
  if (leftLowerLeg) {
    const leftLegAngle = Math.sin(cycle);
    // Math.abs converts negative to positive, multiply by 0.6 for bend amount - i-convert para positive
    leftLowerLeg.rotation.x = leftLegAngle < 0 ? Math.abs(leftLegAngle) * 0.6 : 0;
  }

  // RIGHT KNEE BEND
  // Same as left but opposite timing - same lang sa left pero kabaligtaran ng timing
  if (rightLowerLeg) {
    const rightLegAngle = Math.sin(cycle + Math.PI);
    rightLowerLeg.rotation.x = rightLegAngle < 0 ? Math.abs(rightLegAngle) * 0.6 : 0;
  }

  // LEFT ARM SWING
  // Arms swing opposite to legs (left arm forward when right leg forward)

  if (leftUpperArm) {
    // Add PI to make it opposite of left leg - dagdagan ng PI para opposite
    leftUpperArm.rotation.x = Math.sin(cycle + Math.PI) * 0.3;
  }

  // RIGHT ARM SWING
  // Opposite of right leg - kabaligtaran ng right leg
  if (rightUpperArm) {
    rightUpperArm.rotation.x = Math.sin(cycle) * 0.3;
  }
}

// ========================================
// WALK ANIMATION CONTROLS
// ========================================
/**
 * Start the walking animation 
 */
window.playWalkAnimation = function () {

  if (!currentVRM) {
    updateStatus("Please load a VRM model first!", "error");
    return;
  }

  // Enable walking
  isWalking = true;
  walkTime = 0; // Reset animation 

  // Update button appearance 
  const btn = document.getElementById("walk-btn");
  btn.textContent = "⏸ Pause Walk";
  btn.style.background = "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)";

  updateStatus("Walking animation started!", "success");
};

/**
 * Stop the walking animation and reset bones
 * 
 */
window.stopWalkAnimation = function () {
  if (!currentVRM) return;

  // Disable walking 
  isWalking = false;
  resetBones(); // Return bones to neutral pose

  // Update button appearance 
  const btn = document.getElementById("walk-btn");
  btn.textContent = "▶ Play Walk";
  btn.style.background = "";

  updateStatus("Walking animation stopped", "success");
};

/**
 * neutral pose (T-pose)
 * 
 */
function resetBones() {
  if (!currentVRM) return;

  // List of bones to reset - lista ng mga bone na ire-reset natin
  const boneNames = [
    "hips",
    "spine",
    "leftUpperLeg",
    "leftLowerLeg",
    "rightUpperLeg",
    "rightLowerLeg",
    "leftUpperArm",
    "rightUpperArm",
  ];

  // Reset each bone - isa-isa nating ire-reset
  boneNames.forEach((boneName) => {
    const bone = currentVRM.humanoid.getNormalizedBoneNode(boneName);
    if (bone) {
      bone.rotation.set(0, 0, 0); // Zero out all rotations 
      
      // Reset hip height to original position 
      if (boneName === "hips" && initialBonePositions.hipsY !== undefined) {
        bone.position.y = initialBonePositions.hipsY;
      }
    }
  });
  
  // After resetting, set to neutral pose
  setNeutralPose();
}

/**
 * 
 * I-force manually yung neutral pose -
 */
window.forceNeutralPose = function() {
  if (!currentVRM) {
    updateStatus("Please load a VRM model first!", "error");
    return;
  }
  
  setNeutralPose();
  updateStatus("Forced neutral pose applied!", "success");
};

/**
 * Set the VRM to a natural standing pose (arms down)
 * I-set yung VRM sa natural standing pose - arms down, hindi naka-T
 */
function setNeutralPose() {
  if (!currentVRM) return;

  // Get arm bones - kunin yung arm bones
  const leftUpperArm = currentVRM.humanoid.getNormalizedBoneNode("leftUpperArm");
  const rightUpperArm = currentVRM.humanoid.getNormalizedBoneNode("rightUpperArm");
  const leftLowerArm = currentVRM.humanoid.getNormalizedBoneNode("leftLowerArm");
  const rightLowerArm = currentVRM.humanoid.getNormalizedBoneNode("rightLowerArm");
  const leftHand = currentVRM.humanoid.getNormalizedBoneNode("leftHand");
  const rightHand = currentVRM.humanoid.getNormalizedBoneNode("rightHand");

  // Put arms down by rotating shoulders - ibaba yung arms by rotating yung shoulders
  // SUPER AGGRESSIVE: Sobrang laki ng rotation para talaga bumaba!
  if (leftUpperArm) {
    leftUpperArm.rotation.set(0, 0, 0); 
    leftUpperArm.rotation.z = 1.2; 
    leftUpperArm.rotation.x = 0.3; //  forward rotation 
  }
 
   if (rightUpperArm) {
    rightUpperArm.rotation.set(0, 0, 0); 
    rightUpperArm.rotation.z = -1.2; 
    rightUpperArm.rotation.x = 0.3; //  forward rotation 
  }
  // Bend sa elbows para natural a
  if (leftLowerArm) {
    leftLowerArm.rotation.set(0, 0, 0); // Reset muna
    leftLowerArm.rotation.z = -0.3; 
    leftLowerArm.rotation.x = 0.2; // Forward bend
  }
  if (rightLowerArm) {
    rightLowerArm.rotation.set(0, 0, 0); 
    rightLowerArm.rotation.z = 0.3; // Increased from 0.15
    rightLowerArm.rotation.x = 0.2; 
  }

  // no t pose
  if (leftHand) {
    leftHand.rotation.set(0, 0, -0.2);
  }
  if (rightHand) {
    rightHand.rotation.set(0, 0, 0.2);
  }
}

// ========================================
// VRM LOADING
// ========================================
/**
 * Load a VRM file and add it to the scene
 * I-load yung VRM file tapos idagdag sa scene - dito mo ilalagay yung avatar mo
 * @param {File} file - The VRM file from file input - yung file na pinili mo
 */
async function loadVRM(file) {
  try {
    updateStatus("Loading VRM model...", "");

    // Create a URL from the file blob - gawing URL yung file para ma-load
    const blob = new Blob([file], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);

    
    const loader = new GLTFLoader();
    loader.register((parser) => {
      return new VRMLoaderPlugin(parser);
    });

    
    const gltf = await loader.loadAsync(url);
    const vrm = gltf.userData.vrm; // nandito yung VRM data

    // REMOVE OLD MODEL (if any)
    if (currentVRM) {
      scene.remove(currentVRM.scene); // Remove from scene 
      VRMUtils.deepDispose(currentVRM.scene); // Free memory -
    }

    // SET NEW MODEL
    currentVRM = vrm;

    // Reset animation state
    isWalking = false;
    initialBonePositions = {};
    walkTime = 0;

    // ADD TO SCENE 
    scene.add(vrm.scene);

    // POSITION AND ROTATE MODEL 
    vrm.scene.rotation.y = Math.PI; // Rotate 180° to face camera 
    vrm.scene.position.set(0, 0, 0); // Center at origin 

    // FIX T-POSE -
    // VRM0 models need rotation fix
    VRMUtils.rotateVRM0(vrm);
    
    // ineutral standing pose para di naka T pose
    setNeutralPose();
    
    // Set again after a small delay para sigurado
    setTimeout(() => {
      setNeutralPose();
    }, 100);

    // Show success message - success message para alam mo nag-load na
    updateStatus(`VRM loaded! Model: ${vrm.meta?.name || "Unknown"}`, "success");

    // Clean up temporary URL - linisin yung temporary URL, para organized
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error loading VRM:", error);
    updateStatus("Error loading VRM: " + error.message, "error");
  }
}

/// ===== FACIAL EXPRESSIONS =====
/**
 * Play a facial expression on the VRM model
 * I-set yung facial expression - happy, sad, etc. - 
 */
window.playExpression = function (expressionName) {
  if (!currentVRM) {
    updateStatus("Please load a VRM model first!", "error");
    return;
  }

  try {
    const expressionManager = currentVRM.expressionManager;

    if (!expressionManager) {
      updateStatus("This VRM does not support expressions", "error");
      return;
    }

    // List of all possible expressions to reset 
    const allExpressions = [
      "happy",
      "sad",
      "angry",
      "relaxed",
      "neutral",
      "aa", "ih", "ou", "ee", "oh",
      "blink", "blinkLeft", "blinkRight",
      "lookUp", "lookDown", "lookLeft", "lookRight"
    ];

    // RESET ALL EXPRESSIONS TO 0
    allExpressions.forEach(expr => {
      try {
        expressionManager.setValue(expr, 0);
      } catch (e) {
        // Expression not available in this model
      }
    });

    // SET TARGET EXPRESSION TO 1.0 (100%) 
    // Now we actually SET neutral to 1.0 instead of leaving everything at 0
    try {
      expressionManager.setValue(expressionName, 1.0);
    } catch (e) {
      // If expression doesn't exist, that's okay for neutral 
      if (expressionName !== "neutral") {
        updateStatus(`Expression "${expressionName}" not available in this model`, "error");
        return;
      }
    }

    updateStatus(`Expression: ${expressionName.toUpperCase()}`, "success");
  } catch (error) {
    console.error("Error setting expression:", error);
    updateStatus("Error setting expression: " + error.message, "error");
  }
};

// ========================================
// BACKGROUND COLOR
// ========================================
// Listen for background color changes
const bgSelect = document.getElementById("background-select");
bgSelect.addEventListener("change", (e) => {
  const type = e.target.value;

  // Set scene background based on selection 
  switch (type) {
    case "dark":
      scene.background = new THREE.Color(0x212121); 
      break;
    case "white":
      scene.background = new THREE.Color(0xffffff); 
      break;
    case "gradient1":
      scene.background = new THREE.Color(0x4a90e2); //
      break;
    case "gradient2":
      scene.background = new THREE.Color(0xe74c3c);
      break;
    case "sky":
      scene.background = new THREE.Color(0x87ceeb); 
      break;
  }

  updateStatus("Background changed!", "success");
});

// ========================================
// CAMERA PRESETS
// ========================================
/**
 * Move camera to predefined positions
 * I-move yung camera sa preset positions -
 * @param {string} view - Camera preset name 
 */
window.setCameraView = function (view) {
  // Check if model is loaded - check muna kung may avatar
  if (!currentVRM) {
    updateStatus("Please load a VRM model first!", "error");
    return;
  }

  // Move camera based on preset -
  switch (view) {
    case "front":
      // Face view 
      camera.position.set(0, 1.4, 2);
      controls.target.set(0, 1.2, 0);
      break;
    case "side":
      // Side profile view 
      camera.position.set(2, 1.4, 0);
      controls.target.set(0, 1.2, 0);
      break;
    case "fullbody":
      // Full body view 
      camera.position.set(0, 1, 3.5);
      controls.target.set(0, 0.8, 0);
      break;
    case "closeup":
      // Close up face view 
      camera.position.set(0, 1.5, 0.8);
      controls.target.set(0, 1.4, 0);
      break;
  }

  controls.update(); // Apply camera changes
  updateStatus(`Camera: ${view.toUpperCase()}`, "success");
};

// ========================================
// SCREENSHOT
// ========================================
/**
 * Take a screenshot of the current view and download it
 */
window.takeScreenshot = function () {
  try {
   
    renderer.render(scene, camera);
    
    // Convert canvas to image data png format
    const dataURL = renderer.domElement.toDataURL("image/png");

    // Create download link 
    const link = document.createElement("a");
    link.download = `vrm-screenshot-${Date.now()}.png`; // Filename with timestamp
    link.href = dataURL;
    link.click(); // Trigger download 

    updateStatus("Screenshot saved!", "success");
  } catch (error) {
    console.error("Screenshot error:", error);
    updateStatus("Error taking screenshot", "error");
  }
};

// ========================================
// TOGGLE GRID
// ========================================
/**
 * Show or hide the floor grid
 */
window.toggleGrid = function () {
  gridHelper.visible = !gridHelper.visible; // Toggle on/off
  updateStatus("Grid " + (gridHelper.visible ? "shown" : "hidden"), "success");
};

// ========================================
// RESET ALL SETTINGS
// ========================================
/**
 *
 * I-reset lahat pabalik sa default g
 */
window.resetModel = function () {
  // Stop animation 
  isWalking = false;
  resetBones();

  // Reset walk button - i-reset yung button
  const btn = document.getElementById("walk-btn");
  btn.textContent = "▶ Play Walk";
  btn.style.background = "";

  // Reset model position 
  if (currentVRM) {
    currentVRM.scene.position.set(0, 0, 0);
    currentVRM.scene.rotation.y = Math.PI;
  }

  // Reset camera
  camera.position.set(0, 1.4, 2);
  controls.target.set(0, 1.2, 0);
  controls.update();

  // Reset expression 
  playExpression("neutral");

  // Reset background
  scene.background = new THREE.Color(0x212121);
  bgSelect.value = "dark";

  updateStatus("All settings reset!", "success");
};

// ========================================
// STATUS MESSAGES
// ========================================
/**
 * D
 * I-display yung status message para alam ng user kung ano nangyayari
 * @param {string} message - Message text - yung text na ipapakita
 * @param {string} type - Message type ('success', 'error', or '') - kung anong type, para alam kung anong kulay
 */
function updateStatus(message, type = "") {
  const statusDiv = document.getElementById("status");
  statusDiv.className = type; 

 
  if (message.includes("Loading")) {
    statusDiv.innerHTML = '<span class="loading"></span>' + message;
  } else {
    statusDiv.textContent = message;
  }
}

// ========================================
// FILE INPUT HANDLER
// ========================================

document.getElementById("vrm-file").addEventListener("change", (event) => {
  const file = event.target.files[0]; // Get selected file - kunin yung piniling file
  if (file) {
    loadVRM(file); 
  }
});

// ========================================
// START APPLICATION
// ========================================

init();