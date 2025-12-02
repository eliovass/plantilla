// --- VARIABLES GLOBALES ---
let scene, camera, renderer; // Scene, Camera, Renderer para la vista GRANDE (Fondo)
let miniScene, miniCamera, miniRenderer, miniOrbitControls; // Elementos para la vista MINIATURA
let panel, pivotGroup; // Elementos 3D del panel
let isManualMode = true; // Estado inicial: Modo Manual

// Elementos de la UI
const graficoContenedor = document.getElementById('grafico-miniatura');
const indicadorGrados = document.getElementById('indicador-grados');
const slider = document.getElementById('regulador-grados');
const modoBtn = document.getElementById('modo-automatico');
const climaData = {
    temp: document.getElementById('temp'),
    nubes: document.getElementById('nubes'),
    humedad: document.getElementById('humedad'),
    presion: document.getElementById('presion')
};

// --- INICIALIZACIÓN DE THREE.JS ---
function init() {
    // 1. ESCENA PRINCIPAL (Solo fondo y suelo - estático)
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // Fondo azul cielo
    
    // Cámara y Renderizador estáticos para el fondo
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 10);
    
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
    
    // Suelo (Plano de color arena)
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(30, 30),
        new THREE.MeshStandardMaterial({ color: 0xc2b280, metalness: 0.1, roughness: 0.8 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    
    // 2. ESCENA MINIATURA (Panel 3D interactivo - va en el panel de control)
    miniScene = new THREE.Scene();
    miniScene.background = new THREE.Color(0xffffff); // Fondo blanco dentro del panel

    // Dimensiones del contenedor
    const containerWidth = graficoContenedor.clientWidth;
    const containerHeight = graficoContenedor.clientHeight;

    // Cámara Miniatura
    miniCamera = new THREE.PerspectiveCamera(40, containerWidth / containerHeight, 0.1, 100);
    // Ajuste de posición de cámara para la vista didáctica del panel (zoom in)
    miniCamera.position.set(5, 3.5, 6.5); 
    miniCamera.lookAt(0, 2.5, 0); // Mira hacia el centro del panel

    // Renderizador Miniatura
    miniRenderer = new THREE.WebGLRenderer({ antialias: true });
    miniRenderer.setSize(containerWidth, containerHeight);
    graficoContenedor.appendChild(miniRenderer.domElement);

    // 3. Luces (Solo en la escena miniatura)
    miniScene.add(new THREE.AmbientLight(0xffffff, 0.6)); 
    const sunLight = new THREE.DirectionalLight(0xffffff, 2.5);
    sunLight.position.set(10, 15, 5); 
    miniScene.add(sunLight);

    // 4. Creación del Modelo de Seguidor Solar (Agregado a la miniScene)
    createSolarTrackerModel();

    // 5. Controles de Órbita (Solo para la miniatura)
    miniOrbitControls = new THREE.OrbitControls(miniCamera, miniRenderer.domElement);
    miniOrbitControls.enableDamping = true; 
    miniOrbitControls.target.set(0, 2.5, 0); // Fija el objetivo en el panel
    miniOrbitControls.minDistance = 5; 
    miniOrbitControls.maxDistance = 20;
    
    // 6. Configuración de Eventos y UI
    setupEventListeners();
    updateClimateData();
    setMode(true); 
    
    window.addEventListener('resize', onWindowResize, false);
}

// --- CREACIÓN DEL MODELO 3D (Panel, Pilares y Eje) ---
function createSolarTrackerModel() {
    // Materiales
    const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.2 });
    const pilarMaterial = new THREE.MeshStandardMaterial({ color: 0x404040, metalness: 0.5, roughness: 0.5 }); // Gris oscuro
    const ejeMaterial = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.3 }); // Eje metálico

    const panelWidth = 6;
    const panelHeight = 3;
    const panelThickness = 0.1;
    const pilarHeight = 2.5;
    const pilarSize = 0.4;
    const ejeRadius = 0.15;
    const pillarSpacing = panelWidth * 0.8; 

    // 1. Pilares (Cilíndricos)
    const pilarGeometry = new THREE.CylinderGeometry(pilarSize, pilarSize, pilarHeight, 32);
    
    // Pilar Izquierdo
    const pilar1 = new THREE.Mesh(pilarGeometry, pilarMaterial);
    pilar1.position.set(-pillarSpacing / 2, pilarHeight / 2, 0); 
    miniScene.add(pilar1); // Se añade a la miniScene
    
    // Pilar Derecho
    const pilar2 = new THREE.Mesh(pilarGeometry, pilarMaterial);
    pilar2.position.set(pillarSpacing / 2, pilarHeight / 2, 0);
    miniScene.add(pilar2); // Se añade a la miniScene
    
    // 2. Eje de Rotación (Cilíndrico horizontal)
    const ejeLength = pillarSpacing + pilarSize * 1.5; 
    const ejeGeometry = new THREE.CylinderGeometry(ejeRadius, ejeRadius, ejeLength, 32);
    const eje = new THREE.Mesh(ejeGeometry, ejeMaterial);
    
    eje.rotation.z = Math.PI / 2; 
    eje.position.y = pilarHeight + ejeRadius; 
    miniScene.add(eje); // Se añade a la miniScene

    // 3. Panel Solar (Malla)
    const panelGeometry = new THREE.BoxGeometry(panelWidth, panelThickness, panelHeight);
    panel = new THREE.Mesh(panelGeometry, panelMaterial);

    // 4. Grupo de Pivote
    pivotGroup = new THREE.Group();
    pivotGroup.add(panel);
    
    pivotGroup.position.y = pilarHeight + ejeRadius; 
    panel.position.set(0, 0.5 * panelHeight, 0); 
    
    miniScene.add(pivotGroup); // Se añade a la miniScene
    
    updatePanelRotation(0); 
}

// --- LÓGICA DE INTERACCIÓN Y MODOS (Sin cambios) ---

function setupEventListeners() {
    slider.addEventListener('input', (event) => {
        if (isManualMode) {
            updatePanelRotation(parseFloat(event.target.value));
        }
    });

    modoBtn.addEventListener('click', () => {
        setMode(!isManualMode);
    });
}

function setMode(manualMode) {
    isManualMode = manualMode;
    
    if (isManualMode) {
        slider.disabled = false;
        modoBtn.textContent = "Activar Modo Automático";
        modoBtn.classList.remove('manual');
    } else {
        slider.disabled = true;
        modoBtn.textContent = "Volver a Modo Manual";
        modoBtn.classList.add('manual');
    }
}

function updatePanelRotation(degrees) {
    const radians = degrees * (Math.PI / 180);
    pivotGroup.rotation.x = radians; 
    indicadorGrados.innerText = `Ángulo: ${degrees.toFixed(2)}°`;
}

// --- DATOS CLIMÁTICOS (Sin cambios) ---

function updateClimateData() {
    const data = {
        temperatura: '25.5 °C',
        nubes: 'Parcialmente Nublado',
        humedad: '70 %',
        presion: '1005.2 hPa'
    };

    climaData.temp.textContent = data.temperatura;
    climaData.nubes.textContent = data.nubes;
    climaData.humedad.textContent = data.humedad;
    climaData.presion.textContent = data.presion;
}

// --- BUCLE PRINCIPAL Y EVENTOS DE VENTANA ---

function onWindowResize() {
    // Renderizador principal (fondo)
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);

    // Renderizador miniatura
    const containerWidth = graficoContenedor.clientWidth;
    const containerHeight = graficoContenedor.clientHeight;
    miniCamera.aspect = containerWidth / containerHeight;
    miniCamera.updateProjectionMatrix();
    miniRenderer.setSize(containerWidth, containerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    
    // 1. Renderiza el fondo estático
    renderer.render(scene, camera);

    // 2. Renderiza la escena interactiva en el panel de control
    miniOrbitControls.update();
    miniRenderer.render(miniScene, miniCamera);
}

// Inicia el programa
init();
animate();