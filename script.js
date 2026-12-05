const pageHistory = [];
let settingsPaused = false;
let selectedCharacter = null;
let character1WaveTimeout;
let draggedPet = null;
let draggedPetPageId = null;
let draggedPetPointerId = null;
let petDragOffsetX = 0;
let petDragOffsetY = 0;
let petDragStartX = 0;
let petDragStartY = 0;
let petDragDistance = 0;
let petPointerSamples = [];
let petThrowFrame = null;
let basketballMessageTimeout = null;
let draggedSoap = null;
let draggedSoapPointerId = null;
let soapDragPointer = null;
let soapDragStart = null;
let soapDragOffsetX = 0;
let soapDragOffsetY = 0;
let soapDragHasMoved = false;
let soapDragPassedOverPet = false;
const petPositions = new Map();

function getPetSize() {
  if (window.innerWidth <= 900 && window.innerHeight <= 500) {
    return Math.min(window.innerWidth * 0.3, window.innerHeight * 0.2);
  }
  if (window.innerWidth <= 1100) {
    return Math.min(window.innerWidth * 0.4, window.innerHeight * 0.3);
  }
  return Math.min(window.innerWidth * 0.6, 360);
}

function getPetLeft(size) {
  return window.innerWidth > 600 && window.innerWidth <= 1100
    ? 14
    : (window.innerWidth - size) / 2;
}

function updateSelectedPet(pageId) {
  const selectedPet = document.getElementById("selected-pet");
  const selectedPage = document.getElementById(pageId);
  const isGamePage =
    pageId.startsWith("Game") ||
    selectedPage.classList.contains("game1-page") ||
    selectedPage.classList.contains("car-game-page");
  const isChoosingCharacter = selectedPage.classList.contains("character-page");
  const isSettingsPage = pageId === "settings";
  const isCenteredPetPage = ["menu", "sida1", "sida2", "sida7"].includes(pageId);
  const canDragPet = isCenteredPetPage && selectedCharacter === "character1";
  const hoop = document.getElementById("basketball-hoop");
  hoop.hidden = pageId !== "menu" || !canDragPet;
  selectedPet.hidden =
    selectedCharacter !== "character1" ||
    isChoosingCharacter ||
    isGamePage ||
    isSettingsPage;
  selectedPet.classList.toggle(
    "wash-page-pet",
    pageId === "sida3" && selectedCharacter === "character1",
  );
  let petPosition = petPositions.get(pageId);
  if (!petPosition && isCenteredPetPage) {
    const size = getPetSize();
    const floorTop = document
      .querySelector(".window-bottom-line")
      .getBoundingClientRect().top;
    petPosition = {
      left: getPetLeft(size),
      top: Math.max(
        0,
        Math.min(
          floorTop - size + size * 0.12,
          window.innerHeight - size,
        ),
      ),
    };
    petPositions.set(pageId, petPosition);
  }

  selectedPet.classList.toggle("centered", isCenteredPetPage && !petPosition);
  selectedPet.draggable = false;
  selectedPet.classList.toggle("draggable", canDragPet);
  selectedPet.style.left = petPosition ? `${petPosition.left}px` : "";
  selectedPet.style.top = petPosition ? `${petPosition.top}px` : "";
  selectedPet.style.right = petPosition ? "auto" : "";
  selectedPet.style.bottom = petPosition ? "auto" : "";
  selectedPet.style.transform = petPosition ? "none" : "";
  if (pageId === "sida3" && selectedCharacter === "character1") {
    selectedPet.style.left = "50%";
    selectedPet.style.top = `${getPetFloorPosition(selectedPet)}px`;
    selectedPet.style.right = "auto";
    selectedPet.style.bottom = "auto";
    selectedPet.style.transform = "translateX(-50%)";
  }
  if (selectedCharacter !== null) {
      selectedPet.querySelector("img").alt =
        `Selected pet: Character ${selectedCharacter.slice(-1)}`;
    }
}

function startPetDrag(event) {
  const selectedPet = event.currentTarget;
  if (
    !selectedPet.classList.contains("draggable") ||
    !event.isPrimary ||
    event.button !== 0 ||
    draggedPet
  ) {
    return;
  }

  const bounds = selectedPet.getBoundingClientRect();
  if (petThrowFrame !== null) {
    cancelAnimationFrame(petThrowFrame);
    petThrowFrame = null;
  }
  selectedPet.querySelector("img").style.transform = "";
  selectedPet.classList.remove("falling");
  selectedPet.style.left = `${bounds.left}px`;
  selectedPet.style.top = `${bounds.top}px`;
  draggedPet = selectedPet;
  draggedPetPointerId = event.pointerId;
  draggedPetPageId = document.querySelector(".page:not(.hidden)")?.id;
  if (!draggedPetPageId) {
    draggedPet = null;
    draggedPetPointerId = null;
    return;
  }
  selectedPet.setPointerCapture(event.pointerId);
  petDragOffsetX = event.clientX - bounds.left;
  petDragOffsetY = event.clientY - bounds.top;
  petDragStartX = event.clientX;
  petDragStartY = event.clientY;
  petDragDistance = 0;
  petPointerSamples = [{ x: event.clientX, y: event.clientY, time: performance.now() }];
  petPositions.set(draggedPetPageId, { left: bounds.left, top: bounds.top });
  selectedPet.classList.remove("centered");
  selectedPet.style.left = `${bounds.left}px`;
  selectedPet.style.top = `${bounds.top}px`;
  selectedPet.style.right = "auto";
  selectedPet.style.bottom = "auto";
  selectedPet.style.transform = "none";
  selectedPet.classList.add("dragging");
  event.preventDefault();
}

function movePetDrag(event) {
  if (!draggedPet || event.pointerId !== draggedPetPointerId) {
    return;
  }

  recordPetPointerSample(event);
  const maxLeft = window.innerWidth - draggedPet.offsetWidth;
  const maxTop = window.innerHeight - draggedPet.offsetHeight;
  const left = Math.min(Math.max(0, event.clientX - petDragOffsetX), maxLeft);
  const top = Math.min(Math.max(0, event.clientY - petDragOffsetY), maxTop);
  petDragDistance = Math.hypot(
    event.clientX - petDragStartX,
    event.clientY - petDragStartY,
  );
  petPositions.set(draggedPetPageId, { left, top });
  draggedPet.style.left = `${left}px`;
  draggedPet.style.top = `${top}px`;
}

function stopPetDrag(event) {
  if (
    !draggedPet ||
    (event.pointerId !== undefined && event.pointerId !== draggedPetPointerId)
  ) {
    return;
  }

  recordPetPointerSample(event);
  const pet = draggedPet;
  const currentBounds = pet.getBoundingClientRect();
  const top = getPetFloorPosition(pet);
  const position = {
    left: currentBounds.left,
    top,
  };
  const startPosition = {
    left: currentBounds.left,
    top: currentBounds.top,
  };
  petPositions.set(draggedPetPageId, startPosition);
  pet.classList.remove("dragging");
  const releaseVelocity = getPetReleaseVelocity();
  const isAirborne = currentBounds.top < top - 12;
  const isFastThrow = Math.hypot(releaseVelocity.x, releaseVelocity.y) >= 650;
  if (isAirborne && isFastThrow) {
    throwPetInDirection(pet, draggedPetPageId, position, releaseVelocity);
  } else {
    petPositions.set(draggedPetPageId, position);
    pet.style.top = `${top}px`;
  }
  petDragDistance = 0;
  petPointerSamples = [];
  draggedPet = null;
  draggedPetPageId = null;
  draggedPetPointerId = null;
}

function recordPetPointerSample(event) {
  const time = performance.now();
  const lastSample = petPointerSamples.at(-1);
  if (
    lastSample &&
    lastSample.x === event.clientX &&
    lastSample.y === event.clientY
  ) {
    return;
  }
  petPointerSamples.push({ x: event.clientX, y: event.clientY, time });
  petPointerSamples = petPointerSamples.filter((sample) => time - sample.time <= 120);
}

function getPetReleaseVelocity() {
  if (petPointerSamples.length < 2) {
    return { x: 0, y: 0 };
  }
  const first = petPointerSamples[0];
  const last = petPointerSamples.at(-1);
  const elapsed = last.time - first.time;
  if (elapsed <= 0) {
    return { x: 0, y: 0 };
  }
  return {
    x: ((last.x - first.x) / elapsed) * 1000,
    y: ((last.y - first.y) / elapsed) * 1000,
  };
}

function throwPetInDirection(pet, pageId, landingPosition, velocity) {
  if (petThrowFrame !== null) {
    cancelAnimationFrame(petThrowFrame);
  }
  clearTimeout(basketballMessageTimeout);

  const start = petPositions.get(pageId);
  const initialVelocityX = Math.max(-1_600, Math.min(1_600, velocity.x));
  const gravity = 3_000;
  const fallDistance = Math.max(0, landingPosition.top - start.top);
  const verticalDirection = Math.sign(velocity.y);
  const verticalDistance =
    verticalDirection < 0 ? start.top : fallDistance;
  const verticalRange =
    verticalDistance * Math.min(Math.abs(velocity.y) / 1_600, 1);
  const initialVelocityY =
    verticalDirection * Math.sqrt(2 * gravity * verticalRange);
  const flightDuration =
    (-initialVelocityY +
      Math.sqrt(initialVelocityY ** 2 + 2 * gravity * fallDistance)) /
    gravity;
  const horizontalRange =
    window.innerWidth * (Math.abs(initialVelocityX) / 1_600);
  const targetLeft = Math.max(
    0,
    Math.min(
      window.innerWidth - pet.offsetWidth,
      start.left + Math.sign(initialVelocityX) * horizontalRange,
    ),
  );
  const hoop = pageId === "menu" ? document.getElementById("basketball-hoop") : null;
  const rim = hoop?.querySelector(".basketball-rim");
  const rimBounds = rim?.getBoundingClientRect();
  const hoopBounds = hoop?.getBoundingClientRect();
  let startTime;
  let hasDunked = false;

  if (hoop) {
    hoop.classList.remove("dunked");
    document.getElementById("basketball-message").hidden = true;
  }

  const animateThrow = (timestamp) => {
    startTime ??= timestamp;
    const elapsed = (timestamp - startTime) / 1000;
    const horizontalProgress = Math.min(elapsed / flightDuration, 1);
    const left = start.left + (targetLeft - start.left) * horizontalProgress;
    const top =
      start.top +
      initialVelocityY * elapsed +
      0.5 * gravity * elapsed * elapsed;
    const visibleTop = Math.max(0, Math.min(top, landingPosition.top));
    const touchesTopNearHoop =
      hoopBounds &&
      top <= 1 &&
      left < hoopBounds.right &&
      left + pet.offsetWidth > hoopBounds.left;

    pet.style.left = `${left}px`;
    pet.style.top = `${visibleTop}px`;
    petPositions.set(pageId, {
      left,
      top: visibleTop,
    });

    if (rimBounds && !hasDunked && touchesTopNearHoop) {
      hasDunked = true;
      petPositions.set(pageId, { left, top: visibleTop });
      throwPetToHoop(pet, pageId, landingPosition);
      return;
    }
    if (top >= landingPosition.top) {
      pet.style.left = `${left}px`;
      pet.style.top = `${landingPosition.top}px`;
      petPositions.set(pageId, { left, top: landingPosition.top });
      petThrowFrame = null;
      return;
    }
    petThrowFrame = requestAnimationFrame(animateThrow);
  };

  petThrowFrame = requestAnimationFrame(animateThrow);
}

function throwPetToHoop(pet, pageId, landingPosition) {
  if (petThrowFrame !== null) {
    cancelAnimationFrame(petThrowFrame);
  }
  clearTimeout(basketballMessageTimeout);

  const hoop = document.getElementById("basketball-hoop");
  const hoopBounds = hoop.getBoundingClientRect();
  const rimBounds = hoop.querySelector(".basketball-rim").getBoundingClientRect();
  const petImage = pet.querySelector("img");
  const dunkScale = 0.8;
  const start = petPositions.get(pageId);
  const destination = {
    left: hoopBounds.left + hoopBounds.width / 2 - pet.offsetWidth / 2,
    top: rimBounds.top - pet.offsetHeight * 0.88 - 8,
  };
  const peak = Math.min(start.top, destination.top) - 100;
  const arcHeight = Math.min(start.top, destination.top) - peak;
  const throwDuration = 700;
  const dunkAt = 0.72;
  let startTime;

  hoop.classList.remove("dunked");
  document.getElementById("basketball-message").hidden = true;

  const animateThrow = (timestamp) => {
    startTime ??= timestamp;
    const progress = Math.min((timestamp - startTime) / throwDuration, 1);
    let left;
    let top;

    if (progress <= dunkAt) {
      const arcProgress = progress / dunkAt;
      const easedProgress =
        arcProgress * arcProgress * (3 - 2 * arcProgress);
      petImage.style.transform = `scale(${1 - arcProgress * 0.2})`;
      left = start.left + (destination.left - start.left) * easedProgress;
      top =
        start.top +
        (destination.top - start.top) * easedProgress -
        arcHeight * 4 * arcProgress * (1 - arcProgress);
    } else {
      const fallProgress = (progress - dunkAt) / (1 - dunkAt);
      const easedFall = fallProgress * fallProgress * (3 - 2 * fallProgress);
      petImage.style.transform = `scale(${dunkScale})`;
      left = destination.left;
      top = destination.top + (landingPosition.top - destination.top) * easedFall;
    }

    pet.style.left = `${left}px`;
    pet.style.top = `${top}px`;
    petPositions.set(pageId, { left, top });

    if (progress >= dunkAt && !hoop.classList.contains("dunked")) {
      hoop.classList.add("dunked");
      document.getElementById("basketball-message").hidden = false;
      basketballMessageTimeout = setTimeout(() => {
        document.getElementById("basketball-message").hidden = true;
        hoop.classList.remove("dunked");
      }, 1_500);
    }

    if (progress < 1) {
      petThrowFrame = requestAnimationFrame(animateThrow);
    } else {
      pet.style.left = `${landingPosition.left}px`;
      pet.style.top = `${landingPosition.top}px`;
      petImage.style.transform = "";
      petPositions.set(pageId, landingPosition);
      petThrowFrame = null;
    }
  };

  petThrowFrame = requestAnimationFrame(animateThrow);
}

function getPetFloorPosition(pet) {
  const floorTop = document
    .querySelector(".window-bottom-line")
    .getBoundingClientRect().top;
  const imageHeight = pet.querySelector("img").getBoundingClientRect().height;
  const transparentBottom = imageHeight * 0.12;
  return Math.max(0, floorTop - pet.offsetHeight + transparentBottom);
}

const selectedPet = document.getElementById("selected-pet");
selectedPet.addEventListener("pointermove", movePetDrag);
window.addEventListener("pointerup", stopPetDrag);
window.addEventListener("pointercancel", stopPetDrag);
window.addEventListener("mouseup", stopPetDrag);
window.addEventListener("pointermove", moveSoapDrag);
window.addEventListener("pointerup", finishSoapDrag);
window.addEventListener("pointercancel", (event) => finishSoapDrag(event, true));
window.addEventListener("resize", () => {
  const activePageId = document.querySelector(".page:not(.hidden)")?.id;
  if (!activePageId) return;

  if (["menu", "sida1", "sida2", "sida3", "sida7"].includes(activePageId)) {
    if (activePageId !== "sida3") {
      const size = getPetSize();
      const floorTop = document
        .querySelector(".window-bottom-line")
        .getBoundingClientRect().top;
      petPositions.set(activePageId, {
        left: getPetLeft(size),
        top: Math.max(
          0,
          Math.min(
            floorTop - size * 0.88,
            window.innerHeight - size,
          ),
        ),
      });
    }
    updateSelectedPet(activePageId);
  }
});

function showPage(pageId, rememberCurrent = true) {
  const currentPage = document.querySelector(".page:not(.hidden)");
  const selectedPage = document.getElementById(pageId);
  if (!selectedPage) {
    throw new Error(`Page not found: ${pageId}`);
  }

  clearTimeout(character1WaveTimeout);
  if (pageId === "character1") {
    const character1Image = selectedPage.querySelector(".character-image");
    character1Image.src = "images/Character1_Wave.png";
    character1WaveTimeout = setTimeout(() => {
      if (!selectedPage.classList.contains("hidden")) {
        character1Image.src = "images/Character1_Basic_Slow%202.png";
      }
    }, 1_500);
  }

  if (pageId === "menu" && currentPage?.classList.contains("character-page")) {
    selectedCharacter = currentPage.id;
  }

  const enteringSettings = pageId === "settings" && currentPage?.id !== "settings";
  const leavingSettings = currentPage?.id === "settings" && pageId !== "settings";
  if (enteringSettings) {
    settingsPaused = true;
    pauseSleepReturnTimer();
  }

  if (rememberCurrent && currentPage && currentPage.id !== pageId) {
    pageHistory.push(currentPage.id);
  }
  document.querySelectorAll(".page").forEach((page) => {
    page.classList.add("hidden");
  });

  if (pageId === "Game1") {
    if (birdGame.pausedForSettings) {
      resumeBirdGame();
    } else {
      resetBirdGame();
    }
  } else if (pageId === "settings" && currentPage?.id === "Game1") {
    pauseBirdGameForSettings();
  } else if (!(pageId === "settings" && birdGame.pausedForSettings)) {
    stopBirdGame();
  }

  if (pageId === "Game2") {
    if (carGame.pausedForSettings) {
      resumeCarGame();
    } else {
      resetCarGame();
    }
  } else if (pageId === "settings" && currentPage?.id === "Game2") {
    pauseCarGameForSettings();
  } else if (!(pageId === "settings" && carGame.pausedForSettings)) {
    stopCarGame();
  }

  if (pageId === "sida6") {
    updateTodayDate();
  }

  selectedPage.classList.remove("hidden");
  updateSelectedPet(pageId);

  if (leavingSettings) {
    settingsPaused = false;
    resumeSleepReturnTimer();
  }

  updateHealthWarning();
}

function goBack() {
  const previousPage = pageHistory.pop() || "start";
  showPage(previousPage, false);
}

const settingValues = {
  volume: 0,
  sfx: 0,
};
let selectedSetting = "volume";

function selectSetting(setting) {
  if (!(setting in settingValues)) {
    throw new Error(`Unknown setting: ${setting}`);
  }

  selectedSetting = setting;
  document.querySelectorAll(".settings-option").forEach((option) => {
    const isSelected = option.dataset.setting === selectedSetting;
    option.classList.toggle("selected", isSelected);
    option.setAttribute("aria-pressed", String(isSelected));
  });
}

function adjustSelectedSetting(amount) {
  settingValues[selectedSetting] = Math.max(
    0,
    Math.min(100, settingValues[selectedSetting] + amount)
  );
  const valueClass = selectedSetting === "volume" ? ".Volym-meter" : ".SFX-meter";
  document.querySelector(valueClass).textContent = String(settingValues[selectedSetting]);
}

document.querySelectorAll(".settings-option").forEach((option) => {
  option.addEventListener("click", () => selectSetting(option.dataset.setting));
});

let happiness = 100;

function updateHappinessDisplay() {
  document.querySelectorAll(".Happiness-count").forEach((element) => {
    element.textContent = happiness;
  });
  document.querySelectorAll(".happiness-meter").forEach((meter) => {
    meter.setAttribute("aria-valuenow", String(happiness));
  });
  document.querySelectorAll(".happiness-meter-fill").forEach((fill) => {
    fill.style.transform = `scaleX(${happiness / 100})`;
    fill.style.backgroundColor =
      happiness <= 30
        ? "#ef4444"
        : happiness <= 50
          ? "#fdba74"
          : "#22c55e";
  });
}

function increaseHappiness() {
  happiness = Math.min(100, happiness + 25);
  updateHappinessDisplay();
}

function decreaseHappieness() {
    happiness =Math.max(0, happiness - 20)
    updateHappinessDisplay();
}

updateHappinessDisplay();

setInterval(() => {
  if (settingsPaused) return;
  happiness = Math.max(0, happiness - 1);
  updateHappinessDisplay();
}, 2_000); // 2,000 milliseconds = 2 seconds

let Health = 100;

function updateHealthDisplay() {
  document.querySelectorAll(".Health-count").forEach((element) => {
    element.textContent = Health;
  });
  document.querySelectorAll(".health-meter").forEach((meter) => {
    meter.setAttribute("aria-valuenow", String(Health));
  });
  document.querySelectorAll(".health-meter-fill").forEach((fill) => {
    fill.style.transform = `scaleX(${Health / 100})`;
    fill.style.backgroundColor =
      Health <= 30 ? "#ef4444" : Health <= 50 ? "#fdba74" : "#22c55e";
  });
  updateHealthWarning();
}

function updateHealthWarning() {
  const activePage = document.querySelector(".page:not(.hidden)");
  const isBirdGame = activePage?.id === "Game1";
  document.getElementById("health-warning").hidden = Health >= 30 || isBirdGame;
}

function increaseHealth() {
  Health = Math.min(100, Health + 25);
  updateHealthDisplay();
}

updateHealthDisplay();

function decreaseHealth() {
  Health = Math.max(0, Health - 10);
  updateHealthDisplay();
}

let thirst = 100;

function updateKitchenStat(stat, value) {
  document.querySelectorAll(`[data-stat="${stat}"]`).forEach((element) => {
    element.textContent = value;
  });
  document
    .querySelectorAll(`[data-meter="${stat}"]`)
    .forEach((fill) => {
      fill.style.width = `${value * 0.88}%`;
      fill.style.backgroundColor =
        value <= 30 ? "#ef4444" : value <= 50 ? "#fdba74" : "#22c55e";
      fill.parentElement.setAttribute("aria-valuenow", String(value));
    });
}

function increaseThirst() {
  thirst = Math.min(100, thirst + 50);
  updateKitchenStat("thirst", thirst);
}

setInterval(() => {
  if (settingsPaused) return;
  hunger = Math.max(0, hunger - 1);
  updateKitchenStat("hunger", hunger);
}, 20_000); // 20,000 milliseconds = 20 seconds

setInterval(() => {
  if (settingsPaused) return;
  thirst = Math.max(0, thirst - 1);
  updateKitchenStat("thirst", thirst);
}, 30_000); // 30,000 milliseconds = 30 seconds


let sleepyness = 0;
let sleepReturnTimer = null;
let sleepReturnDeadline = 100;
let sleepReturnRemaining = 0;

function startSleepReturnTimer() {
  if (settingsPaused || sleepReturnTimer !== null) return;

  sleepReturnDeadline = Date.now() + sleepReturnRemaining;
  sleepReturnTimer = setTimeout(() => {
    sleepReturnTimer = null;
    sleepReturnRemaining = 0;
    if (document.querySelector(".page:not(.hidden)")?.id === "sida2") {
      showPage("menu");
    }
  }, sleepReturnRemaining);
}

function pauseSleepReturnTimer() {
  if (sleepReturnTimer === null) return;

  clearTimeout(sleepReturnTimer);
  sleepReturnTimer = null;
  sleepReturnRemaining = Math.max(0, sleepReturnDeadline - Date.now());
}

function resumeSleepReturnTimer() {
  startSleepReturnTimer();
}

function decreaseSleepyness() {
  sleepyness = Math.max(0, sleepyness - 100);
  updateKitchenStat("sleepyness", sleepyness);
}

function sleepThenReturnToMenu() {
  if (sleepReturnTimer !== null) {
    clearTimeout(sleepReturnTimer);
    sleepReturnTimer = null;
  }

  if (sleepyness <= 25) {
    sleepReturnRemaining = 1_000;
    startSleepReturnTimer();
    return;
  }

  decreaseSleepyness();
  sleepReturnRemaining = 5_000;
  startSleepReturnTimer();
}

setInterval(() => {
  if (settingsPaused) return;
  sleepyness = Math.min(100, sleepyness + 20);
  updateKitchenStat("sleepyness", sleepyness);
}, 60_000); // 60,000 milliseconds = 1 minut

let muddy = 0;

function increaseMuddy() {
  muddy = Math.min(100, muddy + 25);
  updateMuddyDisplay();
  updateHealthDrain();
}

function decreaseMuddy() {
  muddy = Math.max(0, muddy - 50);
  updateMuddyDisplay();
  updateHealthDrain();
}

function updateMuddyDisplay() {
  document.querySelectorAll(".Muddy-count").forEach((element) => {
    element.textContent = String(muddy);
  });
  updateKitchenStat("muddy", muddy);
}

updateMuddyDisplay();

let playtime = 100;
let healthInterval = null;

function updatePlaytimeDisplay() {
  document.querySelectorAll(".Playtime-count").forEach((element) => {
    element.textContent = String(playtime);
  });
  updateKitchenStat("playtime", playtime);
}

function increasePlaytime() {
  playtime = Math.min(100, playtime + 25);
  updatePlaytimeDisplay();
  updateHealthDrain();
}

updatePlaytimeDisplay();

function updateHealthDrain() {
  const needsHealthDrain = playtime === 0 || muddy === 100 || hunger === 0 || thirst === 0;
  if (!needsHealthDrain || Health === 0) {
    if (healthInterval !== null) {
      clearInterval(healthInterval);
      healthInterval = null;
    }
    return;
  }

  if (healthInterval === null) {
    healthInterval = setInterval(() => {
      if (settingsPaused) return;

      if (playtime > 0 && muddy < 100 && hunger > 0 && thirst > 0) {
        clearInterval(healthInterval);
        healthInterval = null;
        return;
      }

      Health = Math.max(0, Health - 1);
      updateHealthDisplay();
      if (Health === 0) {
        clearInterval(healthInterval);
        healthInterval = null;
      }
    }, 2_000);
  }
}

setInterval(() => {
  if (settingsPaused) return;
  playtime = Math.max(0, playtime - 1);
  updatePlaytimeDisplay();
  updateHealthDrain();
}, 1_000); // 1,000 milliseconds = 1 second

let store = 5;

function decreaseStore() {
  store = Math.max(0, store - 5);
  document.getElementById("Store").textContent = store;
}
let sapa = 0;

function updateSapaDisplay() {
  document.querySelectorAll(".sapa-count").forEach((element) => {
    element.textContent = sapa;
  });
}

function buySapa() {
  if (store < 5) {
    window.alert("Not enough Store points.");
    return;
  }

  if (sapa >= 100) {
    window.alert("Sapa inventory is full.");
    return;
  }

  store -= 5;
  sapa += 1;
  document.getElementById("Store").textContent = store;
  updateSapaDisplay();
}

function Wash(muddyDecrease) {
    if (sapa < 1) {
        WashThenReturnStore();
        if (WashThenReturnStore) {
            window.alert("not enough sapa");
            return;
        }
    }
    if (muddy <= 0) {
        return;
  }

    sapa -= 1;
    muddy = Math.max(0, muddy - muddyDecrease);
    updateMuddyDisplay();
    updateSapaDisplay();
    updateHealthDrain();
}

function startSoapDrag(event) {
  if (
    !event.isPrimary ||
    event.button !== 0 ||
    draggedSoap ||
    document.querySelector(".page:not(.hidden)")?.id !== "sida3"
  ) {
    return;
  }

  if (sapa < 1) {
    Wash(50);
    return;
  }

  draggedSoap = event.currentTarget;
  draggedSoapPointerId = event.pointerId;
  soapDragPointer = { x: event.clientX, y: event.clientY };
  soapDragStart = { ...soapDragPointer };
  soapDragHasMoved = false;
  soapDragPassedOverPet = false;
  const bounds = draggedSoap.getBoundingClientRect();
  soapDragOffsetX = event.clientX - bounds.left;
  soapDragOffsetY = event.clientY - bounds.top;
  draggedSoap.setPointerCapture(event.pointerId);
  draggedSoap.classList.add("dragging");
  draggedSoap.style.left = `${bounds.left}px`;
  draggedSoap.style.top = `${bounds.top}px`;
  event.preventDefault();
}

function moveSoapDrag(event) {
  if (!draggedSoap || event.pointerId !== draggedSoapPointerId) {
    return;
  }

  const previousPointer = soapDragPointer;
  soapDragPointer = { x: event.clientX, y: event.clientY };
  soapDragHasMoved ||= Math.hypot(
    event.clientX - soapDragStart.x,
    event.clientY - soapDragStart.y,
  ) >= 12;

  const pet = document.getElementById("selected-pet");
  if (pet && !pet.hidden) {
    const bounds = pet.getBoundingClientRect();
    const soapBounds = draggedSoap.getBoundingClientRect();
    const horizontalPadding = soapBounds.width / 2;
    const verticalPadding = soapBounds.height / 2;
    soapDragPassedOverPet ||= segmentIntersectsRect(
      previousPointer,
      soapDragPointer,
      {
        left: bounds.left - horizontalPadding,
        right: bounds.right + horizontalPadding,
        top: bounds.top - verticalPadding,
        bottom: bounds.bottom + verticalPadding,
      },
    );
  }

  draggedSoap.style.left = `${event.clientX - soapDragOffsetX}px`;
  draggedSoap.style.top = `${event.clientY - soapDragOffsetY}px`;
  event.preventDefault();
}

function finishSoapDrag(event, cancelled = false) {
  if (!draggedSoap || event.pointerId !== draggedSoapPointerId) {
    return;
  }

  const shouldClean = !cancelled && soapDragHasMoved && soapDragPassedOverPet;
  draggedSoap.classList.remove("dragging");
  draggedSoap.style.left = "";
  draggedSoap.style.top = "";
  draggedSoap = null;
  draggedSoapPointerId = null;
  soapDragPointer = null;
  soapDragStart = null;
  soapDragOffsetX = 0;
  soapDragOffsetY = 0;
  soapDragHasMoved = false;
  soapDragPassedOverPet = false;

  if (shouldClean && muddy > 0) {
    Wash(50);
    increaseHappiness(25);
  }
}

function segmentIntersectsRect(start, end, rect) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  let minimum = 0;
  let maximum = 1;
  const p = [-deltaX, deltaX, -deltaY, deltaY];
  const q = [
    start.x - rect.left,
    rect.right - start.x,
    start.y - rect.top,
    rect.bottom - start.y,
  ];

  for (let index = 0; index < p.length; index += 1) {
    if (p[index] === 0) {
      if (q[index] < 0) return false;
      continue;
    }

    const ratio = q[index] / p[index];
    if (p[index] < 0) {
      minimum = Math.max(minimum, ratio);
    } else {
      maximum = Math.min(maximum, ratio);
    }
    if (minimum > maximum) return false;
  }
  return true;
}

function useSoapWithKeyboard(event) {
  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }

  event.preventDefault();
  if (sapa > 0 && muddy > 0) {
    Wash(50);
    increaseHappiness(25);
  } else if (sapa < 1) {
    Wash(50);
  }
}

function WashThenReturnStore()  {
    if (sapa > 1) return false;

  showPage("sida5");
  return true;
}


let mat = 0;

function updateMatDisplay() {
  document.querySelectorAll(".mat-count").forEach((element) => {
    element.textContent = mat;
  });
}

function updateDrinksDisplay() {
  document.querySelectorAll(".drinks-count").forEach((element) => {
    element.textContent = drinks;
  });
}

let drinks = 0;

function buyDrinks() {
  if (store < 5) {
    window.alert("Not enough Store points.");
    return;
  }

  store -= 5;
  drinks = Math.min(100, drinks + 1);
  document.getElementById("Store").textContent = store;
  updateDrinksDisplay();
  console.log("Drinks bought. Current Drinks: " + drinks);
}


let soda = 0;

function buySoda() {
    if (store <5) {
        window.alert("Not enough Store points.");
        return;
    }    

    store-= 5;
    soda = Math.min(100, soda + 1);
    document.getElementById("Store").textContent = store;
    updateSodaDisplay();
    console.log("Soda bought. Current Soda" + soda);
}

function updateSodaDisplay() {
    document.querySelectorAll(".soda-count").forEach((element) => {
        element.textContent = soda;
    }); 
}

function buyMat() {
  if (store < 5) {
    window.alert("Not enough Store points.");
    return;
  }

  store -= 5;
  mat = Math.min(100, mat + 1);
  document.getElementById("Store").textContent = store;
  updateMatDisplay();
  console.log("Mat bought. Current Mat: " + mat);
}

let hunger = 100;

function feed(hungerIncrease) {
  if (mat < 1) {
    window.alert("Not enough Food left.");
    feedThenReturnStore();
    return;
  }
  if (hunger >= 100) {
    return;
  }

  mat -= 1;
  hunger = Math.min(100, hunger + hungerIncrease);
  updateKitchenStat("hunger", hunger);
  updateMatDisplay();
}
function feedThenReturnStore()  {
    if (mat > 1) return false;

  showPage("sida5");
  return true;
}

function Drinking(thirstIncrease) {
    if (drinks < 1) {
        window.alert("Not enough Drinks left.");
        DrinkingThenReturnStore();
        return;
    }
     if (thirst >= 100) {
    return;
  }

    drinks -= 1;
    thirst = Math.min(100, thirst + thirstIncrease);
    updateKitchenStat("thirst", thirst);
    updateDrinksDisplay();
}
function DrinkingThenReturnStore()  {
    if (drinks > 1) return false;

  showPage("sida5");
  return true;
}

function DrinkingSoda(thirstIncrease) {
    if (soda < 1) {
        window.alert("Not enough Soda left.");
        DrinkingSodaThenReturnStore();
        return;
    }
     if (thirst >= 100) {
    return;
  }

    soda -= 1;
    thirst = Math.min(100, thirst + thirstIncrease);
    updateKitchenStat("thirst", thirst);
    updateSodaDisplay();
}
function DrinkingSodaThenReturnStore()  {
    if (soda > 1) return false;

  showPage("sida5");
  return true;
}

let treat = 0;

function feedTreat (hungerIncrease) {
    if (treat <1) {
        window.alert("Not enough treat left.");
        feedTreatThenReturnStore();
        return;
    }
     if (hunger >= 100) {
    return;
  }

    treat -= 1;
    hunger = Math.min(100, hunger + hungerIncrease);
    updateKitchenStat("hunger", hunger);
    updateTreatDisplay();
}
function feedTreatThenReturnStore()  {
    if (treat > 1) return false;

  showPage("sida5");
  return true;
}
function updateTreatDisplay() {
    document.querySelectorAll(".treat-count").forEach((element) => {
        element.textContent = treat;
    }); 
}

function buyTreat() {
    if (store < 5) {
    window.alert("Not enough Store points.");
    return;
  }

  store -= 5;
  treat = Math.min(100, treat + 1);
  document.getElementById("Store").textContent = store;
  updateTreatDisplay();
  console.log("treat bought. Current treat: " + treat);
}

function muddyThenReturnToSida3() {
  if (muddy < 100) return false;

  showPage("sida3");
  return true;
}

const birdGame = {
  state: "Start",
  animationFrame: null,
  lastFrame: 0,
  elapsed: 0,
  birdTop: 0,
  birdVelocity: 0,
  score: 0,
  storePointsCollected: 0,
  pipeCount: 0,
  pipes: [],
  pausedForSettings: false,
  pausedByUser: false,
};

const gamePage = document.getElementById("Game1");
const bird = document.getElementById("bird-1");
const gameMessage = gamePage.querySelector(".message");
const birdGameBackButton = gamePage.querySelector(".back-btn");
const birdPauseOverlay = document.getElementById("bird-game-pause-overlay");
const gameScore = gamePage.querySelector(".score_val");
const gameCoinCount = gamePage.querySelector(".Coin-count");
const birdStartButton = document.getElementById("bird-start");
const birdWidth = 60;
const birdHeight = 44;
const pipeWidth = 60;
const pipeGap = 170;
const gravity = 1400;
const flapVelocity = -430;
const pipeSpeed = 180;

function resetBirdGame() {
  stopBirdGame();
  birdGame.state = "Start";
  birdGame.birdTop = gamePage.clientHeight * 0.4;
  birdGame.birdVelocity = 0;
  birdGame.score = 0;
  birdGame.storePointsCollected = 0;
  birdGame.pipeCount = 0;
  birdGame.elapsed = 0;
  bird.style.display = "none";
  bird.style.top = `${birdGame.birdTop}px`;
  bird.src = "images/bird.png";
  gameScore.textContent = "0";
  gameCoinCount.textContent = "0";
  gameMessage.innerHTML = "Press Space or Arrow Up to start<p>Press Arrow Up or Space to flap</p>";
  gameMessage.classList.add("messageStyle");
  birdGameBackButton.hidden = false
}

function stopBirdGame() {
  if (birdGame.animationFrame !== null) {
    cancelAnimationFrame(birdGame.animationFrame);
    birdGame.animationFrame = null;
  }

  birdGame.pipes.forEach(({ top, bottom, reward }) => {
    top.remove();
    bottom.remove();
    reward?.remove();
  });
  birdGame.pipes = [];
  birdGame.state = "Start";
  birdGame.pausedForSettings = false;
  birdGame.pausedByUser = false;
  birdPauseOverlay.hidden = true;
  birdGameBackButton.hidden = false;
}

function pauseBirdGameForSettings() {
  birdGame.pausedForSettings = true;
  if (birdGame.animationFrame !== null) {
    cancelAnimationFrame(birdGame.animationFrame);
    birdGame.animationFrame = null;
    birdGameBackButton.hidden = false
  }
}

function resumeBirdGame() {
  birdGame.pausedForSettings = false;
  if (birdGame.state !== "Play" || birdGame.pausedByUser) return;

  birdGame.lastFrame = performance.now();
  birdGame.animationFrame = requestAnimationFrame(updateBirdGame);
  birdGameBackButton.hidden = true
}

function toggleBirdGamePause() {
  if (birdGame.state !== "Play") return;

  birdGame.pausedByUser = !birdGame.pausedByUser;
  birdPauseOverlay.hidden = !birdGame.pausedByUser;
  birdGameBackButton.hidden = !birdGame.pausedByUser;
  if (birdGame.pausedByUser) {
    if (birdGame.animationFrame !== null) {
      cancelAnimationFrame(birdGame.animationFrame);
      birdGame.animationFrame = null;
    }
    return;
  }

  birdGame.lastFrame = performance.now();
  birdGame.animationFrame = requestAnimationFrame(updateBirdGame);
}

function startBirdGame() {
  resetBirdGame();
  birdStartButton.textContent = "Start";
  increasePlaytime();
  increaseHappiness();
  increaseHealth();
  increaseMuddy();
  if (muddyThenReturnToSida3()) return;

  birdGame.state = "Play";
  birdPauseOverlay.hidden = true;
  birdGameBackButton.hidden = true;
  birdGame.birdTop = gamePage.clientHeight * 0.4;
  bird.style.display = "block";
  bird.style.top = `${birdGame.birdTop}px`;
  gameMessage.textContent = "";
  gameMessage.classList.remove("messageStyle");
  createPipes();
  birdGame.lastFrame = performance.now();
  birdGame.animationFrame = requestAnimationFrame(updateBirdGame);
  birdGameBackButton.hidden = true
}

function endBirdGame() {
  birdGame.state = "End";
  birdGame.pausedByUser = false;
  birdPauseOverlay.hidden = true;
  birdGameBackButton.hidden = false;
  birdStartButton.textContent = "Restart";
  gameMessage.innerHTML = `Game over!<p>Score: ${birdGame.score}</p><p>Press Space or Arrow Up to play again</p>`;
  gameMessage.classList.add("messageStyle");
}

function createPipes() {
  const boardHeight = gamePage.clientHeight;
  const gapTopRange = Math.max(1, boardHeight - pipeGap - 50);
  const gapTop = 30 + gapTopRange * 0.15 + Math.random() * gapTopRange * 0.7;
  const top = document.createElement("div");
  const bottom = document.createElement("div");
  top.className = "pipe_sprite";
  bottom.className = "pipe_sprite";
  top.style.left = `${gamePage.clientWidth}px`;
  top.style.top = "0";
  top.style.height = `${gapTop}px`;
  bottom.style.left = `${gamePage.clientWidth}px`;
  bottom.style.top = `${gapTop + pipeGap}px`;
  bottom.style.height = `${boardHeight - gapTop - pipeGap}px`;
  gamePage.append(top, bottom);
  birdGame.pipeCount += 1;

  let reward = null;
  if (birdGame.pipeCount % 3 === 0) {
    reward = document.createElement("div");
    reward.className = "store-point";
    reward.textContent = "+5";
    reward.setAttribute("aria-label", "Store point");
    reward.style.left = `${gamePage.clientWidth + (pipeWidth - 36) / 2}px`;
    reward.style.top = `${gapTop + (pipeGap - 36) / 2}px`;
    gamePage.append(reward);
  }

  birdGame.pipes.push({ left: gamePage.clientWidth, top, bottom, reward, scored: false });
}

function updateBirdGame(now) {
  if (birdGame.state !== "Play") return;

  const delta = Math.min((now - birdGame.lastFrame) / 1000, 0.05);
  birdGame.lastFrame = now;
  birdGame.elapsed += delta;
  birdGame.birdVelocity += gravity * delta;
  birdGame.birdTop += birdGame.birdVelocity * delta;
  bird.style.top = `${birdGame.birdTop}px`;

  if (birdGame.elapsed >= 1.5) {
    birdGame.elapsed = 0;
    createPipes();
  }

  const birdLeft = gamePage.clientWidth * 0.25;
  const birdRight = birdLeft + birdWidth;
  const birdBottom = birdGame.birdTop + birdHeight;
  if (birdGame.birdTop < 0 || birdBottom > gamePage.clientHeight) {
    endBirdGame();
    return;
  }

  birdGame.pipes = birdGame.pipes.filter((pipe) => {
    pipe.left -= pipeSpeed * delta;
    pipe.top.style.left = `${pipe.left}px`;
    pipe.bottom.style.left = `${pipe.left}px`;
    if (pipe.reward) {
      pipe.reward.style.left = `${pipe.left + (pipeWidth - 36) / 2}px`;
    }

    const overlapsBird = birdRight > pipe.left && birdLeft < pipe.left + pipeWidth;
    const hitsPipe = birdGame.birdTop < pipe.top.offsetHeight ||
      birdBottom > pipe.bottom.offsetTop;
    if (overlapsBird && hitsPipe) {
      endBirdGame();
      return true;
    }

    if (pipe.reward && !pipe.reward.classList.contains("collected")) {
      const rewardTop = pipe.reward.offsetTop;
      const rewardLeft = pipe.left + (pipeWidth - 36) / 2;
      const collected = birdRight > rewardLeft &&
        birdLeft < rewardLeft + 36 &&
        birdBottom > rewardTop &&
        birdGame.birdTop < rewardTop + 36;
      if (collected) {
        store += 5;
        birdGame.storePointsCollected += 1;
        document.getElementById("Store").textContent = String(store);
        gameCoinCount.textContent = String(birdGame.storePointsCollected);
        pipe.reward.remove();
        pipe.reward = null;
      }
    }

    if (!pipe.scored && pipe.left + pipeWidth < birdLeft) {
      pipe.scored = true;
      birdGame.score += 1;
      gameScore.textContent = String(birdGame.score);
    }

    if (pipe.left + pipeWidth <= 0) {
      pipe.top.remove();
      pipe.bottom.remove();
      pipe.reward?.remove();
      return false;
    }

    return true;
  });

  if (birdGame.state === "Play") {
    birdGame.animationFrame = requestAnimationFrame(updateBirdGame);
  }
}

document.addEventListener("keydown", (event) => {
  if (!document.getElementById("settings").classList.contains("hidden")) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      adjustSelectedSetting(event.key === "ArrowUp" ? 10 : -10);
    }
    return;
  }

  if (gamePage.classList.contains("hidden")) return;

  if (event.key === "Enter") {
    event.preventDefault();
    if (event.repeat) return;
    if (birdGame.state === "Play") {
      toggleBirdGamePause();
    } else if (birdGame.state === "Start") {
      startBirdGame();
    }
    return;
  }

  if (birdGame.pausedByUser) return;

  const isFlapKey = event.code === "Space";
  if ((event.key === "ArrowUp" || isFlapKey) && birdGame.state !== "Play") {
    event.preventDefault();
    startBirdGame();
    return;
  }

  if (event.key === "ArrowUp" || isFlapKey) {
    if (birdGame.state !== "Play") return;
    event.preventDefault();
    birdGame.birdVelocity = flapVelocity;
    bird.style.transform = "rotate(-20deg)";
  }
});

gamePage.addEventListener("pointerdown", (event) => {
  if (event.target instanceof Element && event.target.closest("button")) return;

  event.preventDefault();
  if (birdGame.pausedByUser) return;
  if (birdGame.state !== "Play") {
    startBirdGame();
    return;
  }

  birdGame.birdVelocity = flapVelocity;
  bird.style.transform = "rotate(-20deg)";
});

document.addEventListener("keyup", (event) => {
  if (!gamePage.classList.contains("hidden") &&
      (event.key === "ArrowUp" || event.code === "Space")) {
    bird.style.transform = "rotate(0deg)";
  }
});

birdStartButton.addEventListener("click", startBirdGame);
document.getElementById("bird-up").addEventListener("click", () => {
  if (gamePage.classList.contains("hidden") || birdGame.pausedByUser) return;
  if (birdGame.state !== "Play") {
    startBirdGame();
    return;
  }

  birdGame.birdVelocity = flapVelocity;
  bird.style.transform = "rotate(-20deg)";
});

const carCanvas = document.getElementById("car-game-canvas");
const carContext = carCanvas.getContext("2d");
const carGamePage = document.getElementById("Game2");
const carGameHeading = carGamePage.querySelector("h1");
const gameMessage2 = carGamePage.querySelector(".message2");
const carGameBackMessage = carGamePage.querySelector(".message3");
const carGameScore = carGamePage.querySelector(".car-game-score");
const carGameScorePaused = carGamePage.querySelector(".car-game-scorepaused");
const carGamestorePointsCollectedPaused = carGamePage.querySelector(".carGame-storePointsCollectedPaused");
const carGameCountdown = document.getElementById("car-game-countdown");
const carGameLevelComplete = document.getElementById("car-game-level-complete");
const carPauseOverlay = document.getElementById("car-game-pause-overlay");
const carGameScoreDisplays = carGamePage.querySelectorAll(".car-game-score, .car-game-scorepaused");
const carGameScoreValues = carGamePage.querySelectorAll(".car-game-score span, .car-game-scorepaused span");
const carGameStorePointsCollectedDisplays = carGamePage.querySelectorAll(".carGame-storePointsCollected, .carGame-storePointsCollectedPaused");
const carGameStorePointsCollectedValues = carGamePage.querySelectorAll(".carGame-storePointsCollected span, .carGame-storePointsCollectedPaused span");
let gameOver1DelayTimer = null;
let carGameCountdownTimer = null;
let levelTwoTransitionTimer = null;
let levelTwoTransitionDeadline = 0;
let levelTwoTransitionRemaining = 5_000;
const carGame = {
  state: "ready",
  level: 1,
  animationFrame: null,
  lastFrame: 0,
  speedElapsed: 0,
  speedBonus: 0,
  spawnElapsed: 0,
  roadOffset: 0,
  score: 0,
  playerY: carCanvas.height - 190,
  finishLineY: -40,
  storePointsCollected: 0,
  obstaclesSpawned: 0,
  playerX: carCanvas.width / 2,
  obstacles: [],
  hitObstacle: null,
  coins: [],
  keys: new Set(),
  controlTimers: new Map(),
  pausedForSettings: false,
  pausedByUser: false,
};

function updateCarGameScoreDisplays() {
  carGameScoreValues.forEach((scoreValue) => {
    scoreValue.textContent = String(carGame.score);
  });
}

function setCarGameScoreDisplaysHidden(hidden) {
  carGameScoreDisplays.forEach((scoreDisplay) => {
    scoreDisplay.hidden = hidden;
  });
}

function setCarGameScorePaused(paused) {
  carGameScore.hidden = paused;
  carGameScorePaused.hidden = !paused;
}

function updateCarGameStorePointsCollectedDisplays() {
  carGameStorePointsCollectedValues.forEach((value) => {
    value.textContent = String(carGame.storePointsCollected);
  });
}

function setCarGameStorePointsCollectedDisplaysHidden(hidden) {
  carGameStorePointsCollectedDisplays.forEach((display) => {
    display.hidden = hidden;
  });
}

function setCarGameStorePointsCollectedPaused(paused) {
  carGameStorePointsCollectedDisplays[0].hidden = paused;
  carGamestorePointsCollectedPaused.hidden = !paused;
}

const carGameImages = {
  player: new Image(),
  obstacleOne: new Image(),
  obstacleTwo: new Image(),
  obstacleThree: new Image(),
  obstacleFour: new Image(),
  gameOver1: new Image(),
  crash1: new Image(),
};
carGameImages.player.src = "images/car.png";
carGameImages.obstacleOne.src = "images/Ob1.png.jpg";
carGameImages.obstacleTwo.src = "images/Ob2.png";
carGameImages.obstacleThree.src = "images/Ob3.png.webp";
carGameImages.obstacleFour.src = "images/truck.png.webp";
carGameImages.gameOver1.src = "images/GameOver1.png.jpg";
carGameImages.crash1.src = "images/crash1.png"; 

function carLaneMarkX(column) {
  const roadWidth = carCanvas.width - 96;
  const markWidth = 8;
  const gap = (roadWidth - markWidth * 4) / 5;
  return 48 + gap * (column + 1) + markWidth * column;
}

function carObstacleLaneCenters() {
  const roadLeft = 48;
  const roadRight = carCanvas.width - 48;
  const firstMarkX = carLaneMarkX(0);
  const lastMarkRight = carLaneMarkX(3) + 8;
  const innerLanes = [0, 1, 2].map(
    (gap) => (carLaneMarkX(gap) + carLaneMarkX(gap + 1) + 8) / 2
  );

  return [
    (roadLeft + firstMarkX) / 2,
    ...innerLanes,
    (lastMarkRight + roadRight) / 2,
  ];
}

function drawCarGame() {
  const { width, height } = carCanvas;
  const roadLeft = 48;
  const roadWidth = width - roadLeft * 2;
  

  carContext.fillStyle = "#287a38";
  carContext.fillRect(0, 0, width, height);
  carContext.fillStyle = "#383838";
  carContext.fillRect(roadLeft, 0, roadWidth, height);
  carContext.fillStyle = "#f8e16c";
  carContext.fillRect(roadLeft + 5, 0, 5, height);
  carContext.fillRect(roadLeft + roadWidth - 10, 0, 5, height);
  carContext.fillStyle = "#fff";

  for (let column = 0; column < 4; column += 1) {
    const laneMarkX = carLaneMarkX(column);
    for (let mark = 0; mark < 12; mark += 1) {
      const laneMarkY = (mark * height / 10 + carGame.roadOffset) % height;
      carContext.fillRect(laneMarkX, laneMarkY, 8, 48);
    }
  }

  if (carGame.state === "finish-line-moving" ||
      carGame.state === "finish-crossing" ||
      carGame.state === "level-complete") {
    const squareSize = 20;
    const finishLineTop = carGame.finishLineY;
    for (let row = 0; row < 2; row += 1) {
      for (let column = 0; column * squareSize < roadWidth; column += 1) {
        carContext.fillStyle = (row + column) % 2 === 0 ? "#fff" : "#111";
        carContext.fillRect(
          roadLeft + column * squareSize,
          finishLineTop + row * squareSize,
          squareSize,
          squareSize
        );
      }
    }
  }

  for (const obstacle of carGame.obstacles) {
    const obstacleWidth = obstacle.width ?? 46;
    const obstacleHeight = obstacle.height ?? 58;
    const obstacleImage = obstacle.image;
    if (obstacleImage.complete && obstacleImage.naturalWidth > 0) {
      carContext.drawImage(
        obstacleImage,
        obstacle.x - obstacleWidth / 2,
        obstacle.y,
        obstacleWidth,
        obstacleHeight
      );
    } else {
      carContext.fillStyle = "#d94841";
      carContext.fillRect(
        obstacle.x - obstacleWidth / 2,
        obstacle.y,
        obstacleWidth,
        obstacleHeight
      );
    }
    }

    for (const coin of carGame.coins) {
      carContext.beginPath();
      carContext.fillStyle = "#facc15";
      carContext.strokeStyle = "#fff3a3";
      carContext.lineWidth = 3;
      carContext.arc(coin.x, coin.y + 18, 16, 0, Math.PI * 2);
      carContext.fill();
      carContext.stroke();
      carContext.fillStyle = "#713f12";
      carContext.textAlign = "center";
      carContext.textBaseline = "middle";
      carContext.font = "bold 10px Arial";
      carContext.fillText("+5", coin.x, coin.y + 18);
    }
    carContext.textBaseline = "alphabetic";

    if (carGameImages.player.complete && carGameImages.player.naturalWidth > 0) {
    carContext.drawImage(carGameImages.player, carGame.playerX - 25, carGame.playerY, 50, 76);
  } else {
    carContext.fillStyle = "#facc15";
    carContext.fillRect(carGame.playerX - 20, carGame.playerY + 10, 40, 60);
  }

  if (carGame.state === "over" &&
      carGameImages.gameOver1.complete &&
      carGameImages.gameOver1.naturalWidth > 0) {
    const imageScale = Math.min(
      width * 0.6 / carGameImages.gameOver1.naturalWidth,
      height * 0.6 / carGameImages.gameOver1.naturalHeight
    );
    const imageWidth = carGameImages.gameOver1.naturalWidth * imageScale;
    const imageHeight = carGameImages.gameOver1.naturalHeight * imageScale;
    carContext.drawImage(
      carGameImages.gameOver1,
      (width - imageWidth) / 2,
      (height - imageHeight) / 2,
      imageWidth,
      imageHeight
    );
  }
  if (carGame.hitObstacle &&
      carGameImages.crash1.complete &&
      carGameImages.crash1.naturalWidth > 0) {
    const crashSize = 72;
    carContext.drawImage(
      carGameImages.crash1,
      carGame.hitObstacle.x - crashSize / 2,
      carGame.hitObstacle.y - 7,
      crashSize,
      crashSize
    );
  }
}

function resizeCarGameCanvas() {
  const previousWidth = carCanvas.width;
  const previousHeight = carCanvas.height;
  carCanvas.width = window.innerWidth;
  carCanvas.height = window.innerHeight;
  carGame.playerX = Math.max(
    78,
    Math.min(carCanvas.width - 78, carGame.playerX * carCanvas.width / previousWidth)
  );
  carGame.playerY = carGame.playerY * carCanvas.height / previousHeight;
  carGame.finishLineY = carGame.finishLineY * carCanvas.height / previousHeight;
  drawCarGame();
}

function moveCar(direction) {
  if (carGame.state !== "running" || carGame.pausedByUser) return;

  carGame.playerX = Math.max(
    78,
    Math.min(carCanvas.width - 78, carGame.playerX + direction * 32)
  );
  drawCarGame();
}

function updateCarGame(now) {
  if ((carGame.state !== "running" &&
      carGame.state !== "finish-line-moving" &&
      carGame.state !== "finish-crossing") ||
      carGame.pausedByUser) return;

  const delta = Math.min((now - carGame.lastFrame) / 1000, 0.05);
  carGame.lastFrame = now;

  if (carGame.state === "finish-line-moving") {
    const targetY = carCanvas.height / 2 - 20;
    carGame.roadOffset = (carGame.roadOffset + 300 * delta) % carCanvas.height;
    carGame.finishLineY = Math.min(targetY, carGame.finishLineY + 300 * delta);
    if (carGame.finishLineY >= targetY) {
      carGame.state = "finish-crossing";
    }
    drawCarGame();
    carGame.animationFrame = requestAnimationFrame(updateCarGame);
    return;
  }

  if (carGame.state === "finish-crossing") {
    carGame.playerY -= 260 * delta;
    if (carGame.playerY + 76 <= carGame.finishLineY) {
      completeCarGameLevel();
      return;
    }
    drawCarGame();
    carGame.animationFrame = requestAnimationFrame(updateCarGame);
    return;
  }

  carGame.speedElapsed += delta;
  while (carGame.speedElapsed >= 10) {
    carGame.speedElapsed -= 10;
    carGame.speedBonus += 25;
  }
  carGame.spawnElapsed += delta;
  const speed = 220 + Math.min(carGame.score * 2, 120) + carGame.speedBonus;
    
  carGame.roadOffset = (carGame.roadOffset + speed * delta) % carCanvas.height;
  const direction = Number(carGame.keys.has("ArrowRight") || carGame.keys.has("d")) -
    Number(carGame.keys.has("ArrowLeft") || carGame.keys.has("a"));
  carGame.playerX = Math.max(
    78,
    Math.min(carCanvas.width - 78, carGame.playerX + direction * 250 * delta)
  );

  if (carGame.spawnElapsed >= 0.9) {
    carGame.spawnElapsed = 0;
    const lanes = carObstacleLaneCenters();
    const lane = lanes[Math.floor(Math.random() * lanes.length)];
    const obstacleImages = [
      carGameImages.obstacleOne,
      carGameImages.obstacleTwo,
      carGameImages.obstacleThree,
    ];
    let image = obstacleImages[Math.floor(Math.random() * obstacleImages.length)];
    if (carGame.level === 2 && Math.random() < 1 / 8) {
      image = carGameImages.obstacleFour;
    }
    const isWideObstacle = image === carGameImages.obstacleFour;
    const roadLeft = 48;
    const roadWidth = carCanvas.width - 96;
    const obstacleWidth = isWideObstacle ? roadWidth * 2 / 5 : 48;
    const obstacleHeight = isWideObstacle ? 64 : 58;
    const obstacleX = isWideObstacle
      ? roadLeft + obstacleWidth / 2 +
        Math.random() * (roadWidth - obstacleWidth)
      : lane;
    carGame.obstacles.push({
      x: obstacleX,
      y: -65,
      image,
      width: obstacleWidth,
      height: obstacleHeight,
      passed: false,
    });
    carGame.obstaclesSpawned += 1;

    if (carGame.obstaclesSpawned % 3 === 0) {
      const coinLanes = lanes.filter((coinLane) => coinLane !== lane);
      const coinLane = coinLanes[Math.floor(Math.random() * coinLanes.length)];
      carGame.coins.push({ x: coinLane, y: -65 });
    }
  }

  carGame.obstacles = carGame.obstacles.filter((obstacle) => {
    const levelScoreTarget = carGame.level === 1 ? 100 : 200;
    if (carGame.score >= levelScoreTarget) return false;

    obstacle.y += speed * delta;
    const obstacleWidth = obstacle.width ?? 46;
    const obstacleHeight = obstacle.height ?? 58;
    const hit = Math.abs(obstacle.x - carGame.playerX) < obstacleWidth / 2 + 25 &&
      obstacle.y + obstacleHeight > carCanvas.height - 190 &&
      obstacle.y < carCanvas.height - 105;
    if (hit) {
      carGame.hitObstacle = obstacle;
      endCarGame();
      return false;
    }

    if (!obstacle.passed && obstacle.y > carCanvas.height - 190) {
      obstacle.passed = true;
      carGame.score += 1;
      updateCarGameScoreDisplays();
    }
    return obstacle.y < carCanvas.height;
  });

  if (carGame.state !== "running") return;
  const levelScoreTarget = carGame.level === 1 ? 100 : 200;
  if (carGame.score >= levelScoreTarget) {
    startCarGameFinishSequence();
    carGame.animationFrame = requestAnimationFrame(updateCarGame);
    return;
  }

  carGame.coins = carGame.coins.filter((coin) => {
    coin.y += speed * delta;
    const coinCenterY = coin.y + 18;
    const playerTop = carCanvas.height - 190;
    const playerBottom = carCanvas.height - 105;
    const collected = Math.abs(coin.x - carGame.playerX) < 38 &&
      coinCenterY + 16 > playerTop &&
      coinCenterY - 16 < playerBottom;

    if (collected) {
      store += 5;
      carGame.storePointsCollected += 1;
      document.getElementById("Store").textContent = String(store);
      updateCarGameStorePointsCollectedDisplays();
      return false;
    }
    return coin.y < carCanvas.height;
  });

  drawCarGame();
  if (carGame.state === "running") {
    carGame.animationFrame = requestAnimationFrame(updateCarGame);
  }
}

function startCarGame() {
  if (settingsPaused || carGame.state === "running") return;

  carGameCountdown.hidden = true;
  carGameLevelComplete.hidden = true;
  carGame.state = "running";
  carPauseOverlay.hidden = true;
  carGame.pausedByUser = false;
  carGame.lastFrame = performance.now();
  document.getElementById("car-start").textContent = "Restart";
  drawCarGame();
  carGame.animationFrame = requestAnimationFrame(updateCarGame);
  gameMessage2.textContent = "";
  gameMessage2.classList.remove("message2Style");
  carGameBackMessage.hidden = true;
  updateCarGameScoreDisplays();
  carGameScoreDisplays[0].hidden = false;
  carGameScorePaused.hidden = true;
  updateCarGameStorePointsCollectedDisplays();
  setCarGameStorePointsCollectedPaused(false);

}

function startCarGameCountdown() {
  if (settingsPaused || carGame.state === "countdown") return;

  carGame.state = "countdown";
  carGameCountdown.textContent = "3";
  carGameCountdown.hidden = false;

  let count = 3;
  const showNextCount = () => {
    count -= 1;
    if (count > 0) {
      carGameCountdown.textContent = String(count);
      carGameCountdownTimer = window.setTimeout(showNextCount, 1_000);
      return;
    }

    carGameCountdown.textContent = "Start";
    carGameCountdownTimer = window.setTimeout(() => {
      carGameCountdownTimer = null;
      startCarGame();
    }, 1_000);
  };

  carGameCountdownTimer = window.setTimeout(showNextCount, 1_000);
}

function startCarGameFinishSequence() {
  carGame.state = "finish-line-moving";
  carGame.finishLineY = -40;
  carGame.playerY = carCanvas.height - 190
  carGame.obstacles = [];
  carGame.coins = [];
  carGame.keys.clear();
  carGame.controlTimers.forEach((timer) => clearInterval(timer));
  carGame.controlTimers.clear();
}

function completeCarGameLevel() {
  if (carGame.state !== "finish-crossing") return;

  carGame.animationFrame = null;
  carGame.keys.clear();
  carGame.controlTimers.forEach((timer) => clearInterval(timer));
  carGame.controlTimers.clear();
  carGameLevelComplete.textContent = carGame.level === 1
    ? "Level 1 Complete! Level 2 starts"
    : "Level 2 Complete!";
  carGameLevelComplete.hidden = false;
  carGameBackMessage.hidden = false;
  document.getElementById("car-start").textContent = "Play Again";
  updateCarGameScoreDisplays();
  setCarGameScorePaused(true);
  updateCarGameStorePointsCollectedDisplays();
  setCarGameStorePointsCollectedPaused(true);
  drawCarGame();

  if (carGame.level === 1) {
    carGame.state = "level-transition";
    scheduleLevelTwoStart(levelTwoTransitionRemaining);
    return;
  }

  carGame.state = "level-complete";
}

function scheduleLevelTwoStart(delay) {
  levelTwoTransitionRemaining = delay;
  levelTwoTransitionDeadline = performance.now() + delay;
  levelTwoTransitionTimer = window.setTimeout(startLevelTwo, delay);
}

function startLevelTwo() {
  levelTwoTransitionTimer = null;
  levelTwoTransitionDeadline = 0;
  levelTwoTransitionRemaining = 2_000;
  if (carGame.state !== "level-transition" || settingsPaused) return;

  carGame.level = 2;
  carGame.state = "running";
  carGame.spawnElapsed = 0;
  carGame.roadOffset = 0;
  carGame.obstaclesSpawned = 0;
  carGame.playerX = carCanvas.width / 2;
  carGame.playerY = carCanvas.height - 190;
  carGame.finishLineY = -40;
  carGame.obstacles = [];
  carGame.hitObstacle = null;
  carGame.coins = [];
  carGame.keys.clear();
  carGame.pausedByUser = false;
  carGameLevelComplete.hidden = true;
  carGameBackMessage.hidden = true;
  carGameHeading.textContent = "Car Game - Level 2";
  carPauseOverlay.hidden = true;
  updateCarGameScoreDisplays();
  setCarGameScorePaused(false);
  updateCarGameStorePointsCollectedDisplays();
  setCarGameStorePointsCollectedPaused(false);
  carGame.lastFrame = performance.now();
  drawCarGame();
  carGame.animationFrame = requestAnimationFrame(updateCarGame);
}

function endCarGame() {
  if (carGame.state !== "running") return;

  carGame.state = "crashing";
  carGame.pausedByUser = false;
  carPauseOverlay.hidden = true;
  carGame.keys.clear();
  carGame.animationFrame = null;
  drawCarGame();
  

  gameOver1DelayTimer = window.setTimeout(() => {
    gameOver1DelayTimer = null;
    if (carGame.state !== "crashing") return;

    carGame.state = "over";
    setCarGameScorePaused(true);
    carGame.hitObstacle = null;
    document.getElementById("car-start").textContent = "Restart";
    carGameBackMessage.hidden = false;
    updateCarGameScoreDisplays();
    setCarGameScorePaused(true);
    updateCarGameStorePointsCollectedDisplays();
    setCarGameStorePointsCollectedPaused(true);
    drawCarGame();
  }, 1_000);
}


function resetCarGame() {
  if (levelTwoTransitionTimer !== null) {
    clearTimeout(levelTwoTransitionTimer);
    levelTwoTransitionTimer = null;
  }
  levelTwoTransitionDeadline = 0;
  levelTwoTransitionRemaining = 2_000;
  if (carGameCountdownTimer !== null) {
    clearTimeout(carGameCountdownTimer);
    carGameCountdownTimer = null;
  }
  carGameCountdown.hidden = true;
  carGameLevelComplete.hidden = true;
  if (gameOver1DelayTimer !== null) {
    clearTimeout(gameOver1DelayTimer);
    gameOver1DelayTimer = null;
  }
  if (carGame.animationFrame !== null) {
    cancelAnimationFrame(carGame.animationFrame);
    carGame.animationFrame = null;
  }
  carGame.state = "ready";
  carGame.level = 1;
  carGame.lastFrame = 0;
  carGame.speedElapsed = 0;
  carGame.speedBonus = 0;
  carGame.spawnElapsed = 0;
  carGame.roadOffset = 0;
  carGame.score = 0;
  carGame.storePointsCollected = 0;
  updateCarGameStorePointsCollectedDisplays();
  carGame.obstaclesSpawned = 0;
  carGame.playerX = carCanvas.width / 2;
  carGame.playerY = carCanvas.height - 190;
  carGame.finishLineY = -40;
  carGame.obstacles = [];
  carGame.hitObstacle = null;
  carGame.coins = [];
  carGame.keys.clear();
  carGame.controlTimers.forEach((timer) => clearInterval(timer));
  carGame.controlTimers.clear();
  carGame.pausedForSettings = false;
  carGame.pausedByUser = false;
  carPauseOverlay.hidden = true;
  carGameHeading.textContent = "Car Game";
  updateCarGameScoreDisplays();
  updateCarGameStorePointsCollectedDisplays();
  document.getElementById("car-start").textContent = "Start";
  setCarGameScoreDisplaysHidden(true);
  setCarGameStorePointsCollectedDisplaysHidden(true);
  carGameBackMessage.hidden = false;
  carGameScorePaused.hidden = true;
  carGamestorePointsCollectedPaused.hidden = true;
  drawCarGame();
  gameMessage2.innerHTML = "<p>Use the Left and Right Arrow keys or the buttons to steer</p>";
  gameMessage2.classList.remove("message2Style");
}

function stopCarGame() {
  resetCarGame();
}

function pauseCarGameForSettings() {
  carGame.pausedForSettings = true;
  if (carGame.state === "level-transition" && levelTwoTransitionTimer !== null) {
    clearTimeout(levelTwoTransitionTimer);
    levelTwoTransitionTimer = null;
    levelTwoTransitionRemaining = Math.max(0, levelTwoTransitionDeadline - performance.now());
    levelTwoTransitionDeadline = 0;
  }
  if (carGame.state === "countdown") {
    if (carGameCountdownTimer !== null) {
      clearTimeout(carGameCountdownTimer);
      carGameCountdownTimer = null;
    }
    carGameCountdown.hidden = true;
    carGame.state = "ready";
  }
  if (carGame.animationFrame !== null) {
    cancelAnimationFrame(carGame.animationFrame);
    carGame.animationFrame = null;
    carGameBackMessage.hidden = false;
    carGameScore.hidden = true;
  }
  carGame.keys.clear();
  carGame.controlTimers.forEach((timer) => clearInterval(timer));
  carGame.controlTimers.clear();
}

function resumeCarGame() {
  carGame.pausedForSettings = false;
  carGameBackMessage.hidden = true;
  carGameScoreDisplays[0].hidden = false;
  setCarGameStorePointsCollectedPaused(false);
  carGameScorePaused.hidden = true;

  if (carGame.state === "level-transition") {
    scheduleLevelTwoStart(levelTwoTransitionRemaining);
    return;
  }

  if ((carGame.state !== "running" &&
      carGame.state !== "finish-line-moving" &&
      carGame.state !== "finish-crossing") ||
      carGame.pausedByUser)
    return;

  carGame.lastFrame = performance.now();
  carGame.animationFrame = requestAnimationFrame(updateCarGame);
}

function toggleCarGamePause() { 
  if (carGame.state !== "running") 
    return;


  carGame.pausedByUser = !carGame.pausedByUser;
  carPauseOverlay.hidden = !carGame.pausedByUser;
  carGameBackMessage.hidden = !carGame.pausedByUser;
  updateCarGameScoreDisplays();
  if (carGame.pausedByUser) {
    setCarGameScorePaused(true);
  } else {
    setCarGameScorePaused(false);
  }
  updateCarGameStorePointsCollectedDisplays();
  setCarGameStorePointsCollectedPaused(carGame.pausedByUser);
  if (carGame.pausedByUser) {
    if (carGame.animationFrame !== null) {
      cancelAnimationFrame(carGame.animationFrame);
      carGame.animationFrame = null;
      carGameBackMessage.hidden = false;
    }
    carGame.keys.clear();
    carGame.controlTimers.forEach((timer) => clearInterval(timer));
    carGame.controlTimers.clear();
    return;
  }

  carGame.lastFrame = performance.now();
  carGame.animationFrame = requestAnimationFrame(updateCarGame);
}

document.getElementById("car-start").addEventListener("click", () => {
  resetCarGame();
  startCarGame();
});

document.addEventListener("keydown", (event) => {
  if (document.getElementById("Game2").classList.contains("hidden") || settingsPaused) return;
  if (event.key === "Enter" && carGame.state === "running") {
    event.preventDefault();
    if (event.repeat) return;
    toggleCarGamePause();
    return;
  }
  if (carGame.pausedByUser) {
    carGameBackMessage.hidden = false;
    carGameScorePaused.hidden = false;
    carGamestorePointsCollectedPaused.hidden = false;
    return;
  }
  if ((event.key === "ArrowUp" || event.key === "w") &&
      carGame.state !== "running" && carGame.state !== "countdown") {
    event.preventDefault();
    if (event.repeat) return;
    resetCarGame();
    startCarGameCountdown();
    return;
  }

  if (["ArrowLeft", "ArrowRight", "a", "d"].includes(event.key)) {
    event.preventDefault();
    carGame.keys.add(event.key);
  }
});

document.addEventListener("keyup", (event) => {
  carGame.keys.delete(event.key);
});

for (const [buttonId, key] of [["car-left", "ArrowLeft"], ["car-right", "ArrowRight"]]) {
  const button = document.getElementById(buttonId);
  const direction = key === "ArrowLeft" ? -1 : 1;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (carGame.state !== "running" || settingsPaused || carGame.pausedByUser) return;

    button.setPointerCapture(event.pointerId);
    carGame.keys.add(key);
    moveCar(direction);
    carGame.controlTimers.set(
      buttonId,
      setInterval(() => moveCar(direction), 220)
    );
  });
  const stopSteering = () => {
    carGame.keys.delete(key);
    const timer = carGame.controlTimers.get(buttonId);
    if (timer !== undefined) {
      clearInterval(timer);
      carGame.controlTimers.delete(buttonId);
    }
  };
  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    button.addEventListener(eventName, stopSteering);
  }
}

window.addEventListener("resize", resizeCarGameCanvas);
resizeCarGameCanvas();




const diaryTextArea = document.getElementById("writingArea");
if (diaryTextArea) {
  diaryTextArea.value = localStorage.getItem("MyDairy") || "";
  diaryTextArea.addEventListener("input", () => {
    localStorage.setItem("MyDairy", diaryTextArea.value);
  });
}

for (const day of [1, 2]) {
  const dayDiaryArea = document.getElementById(`day${day}WritingArea`);
  const storageKey = `MyDairyDay${day}`;
  dayDiaryArea.value = localStorage.getItem(storageKey) || "";
  dayDiaryArea.addEventListener("input", () => {
    localStorage.setItem(storageKey, dayDiaryArea.value);
  });
}

function saveDocument() {
  localStorage.setItem("MyDairy", diaryTextArea.value);
}

function saveCalendarDiary(day) {
  const dayDiaryArea = document.getElementById(`day${day}WritingArea`);
  localStorage.setItem(`MyDairyDay${day}`, dayDiaryArea.value);
}

function downloadCalendarDiary(day) {
  const dayDiaryArea = document.getElementById(`day${day}WritingArea`);
  const file = new Blob([dayDiaryArea.value], { type: "text/plain" });
  const fileUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = fileUrl;
  link.download = `My-Digital-Pet-Day-${day}-Diary.txt`;
  link.click();
  URL.revokeObjectURL(fileUrl);
}

function downloadDocument() {
  const file = new Blob([diaryTextArea.value], { type: "text/plain" });
  const fileUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = fileUrl;
  link.download = "My-Digital-Pet-Diary.txt";
  link.click();
  URL.revokeObjectURL(fileUrl);
}

function updateTodayDate() {
  const today = new Date().toLocaleDateString("sv-SE", {
    timeZone: "Europe/Stockholm",
  });
  document.querySelectorAll("#Today").forEach((dateElement) => {
    dateElement.textContent = today;
  });
}

updateTodayDate();
setInterval(updateTodayDate, 60_000);
document.addEventListener("visibilitychange", updateTodayDate);
