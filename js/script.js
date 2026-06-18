let simulationRunning = false;
const output = document.getElementById('output');
const workspace = document.getElementById('workspace');
let componentCounter = 0;
const circuit = {
  arduino: false,
  sensor: false,
  led: false
};

let selectedElement = null;
const componentState = {};

let buzzerOscillator = null;
let buzzerAudio = null;

let simulationErrors = [];

// ===== jsPlumb =====
const instance = jsPlumb.getInstance({
  Connector: ['Bezier', { curviness: 60 }],
  PaintStyle: {
    stroke: '#333',
    strokeWidth: 2,
    outlineStroke: 'transparent',
    outlineWidth: 6
  },
  HoverPaintStyle: { stroke: '#ff5252', strokeWidth: 3 },
  EndpointStyle: { fill: '#222', radius: 3 }
});

instance.setContainer(workspace);

function cleanupDanglingWires() {
  instance.getAllConnections().forEach(conn => {
    const sourceExists =
      conn.sourceId && document.getElementById(conn.sourceId);

    const targetExists =
      conn.targetId && document.getElementById(conn.targetId);

    const sourceIsPin =
      conn.source && conn.source.classList && conn.source.classList.contains('pin');

    const targetIsPin =
      conn.target && conn.target.classList && conn.target.classList.contains('pin');

    if (!sourceExists || !targetExists || !sourceIsPin || !targetIsPin) {
      instance.deleteConnection(conn);
    }
  });

  instance.repaintEverything();
}

instance.bind('connectionAborted', (info) => {
  const conn = info.connection || info;

  if (conn) {
    try {
      instance.deleteConnection(conn);
    } catch (e) {
      console.log('connectionAborted cleanup');
    }
  }

  setTimeout(() => {
    cleanupDanglingWires();
    runSimulation();
  }, 0);
});


instance.bind('connectionDragStop', (conn) => {
  setTimeout(() => {
    cleanupDanglingWires();
    runSimulation();
  }, 0);
});


workspace.addEventListener('mouseup', () => {
  setTimeout(() => {
    cleanupDanglingWires();
  }, 50);
});


instance.bind('connection', (info) => {

  const newConn = info.connection;

  const togglePins = [
  newConn.sourceId,
  newConn.targetId
].filter(pinId => {
  const parsed = parsePinId(pinId);

  if (!parsed) return false;

  const component =
    componentState[parsed.componentId];

  return component &&
    component.type === 'toggle';
});

for (const pinId of togglePins) {

  const count =
    instance.getAllConnections()
      .filter(conn =>
        conn.sourceId === pinId ||
        conn.targetId === pinId
      ).length;

  if (count > 1) {

    instance.deleteConnection(newConn);

    alert(
      'До одного контакту Toggle Switch можна підключити тільки один провідник'
    );

    return;
  }
}

  const exists = instance.getAllConnections().some(conn =>
    conn !== newConn &&
    (
      (conn.sourceId === newConn.sourceId && conn.targetId === newConn.targetId) ||
      (conn.sourceId === newConn.targetId && conn.targetId === newConn.sourceId)
    )
  );

  if (exists) {
    instance.deleteConnection(newConn);
    return;
  }

  runSimulation();

  newConn.bind('contextmenu', (conn, e) => {
    e.preventDefault();
if (confirm('Видалити провід?')) {
  instance.deleteConnection(newConn);
  cleanupDanglingWires();
  runSimulation();
}
  });
});


function deleteConnectedWires(elementId){

  const allConnections = instance.getAllConnections();

  allConnections.forEach(conn => {

    const sourceMatch =
      conn.sourceId.includes(elementId);

    const targetMatch =
      conn.targetId.includes(elementId);

    if(sourceMatch || targetMatch){

      instance.deleteConnection(conn);

    }

  });

}


function enableDelete(el) {
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();

    if (!confirm('Видалити компонент?')) return;

    deleteConnectedWires(el.id);

    instance.removeAllEndpoints(el);
    instance.repaintEverything();


    stopBuzzerSound();

 Object.keys(componentState).forEach(id => {

  const component =
    componentState[id];

  if(component.type !== 'buzzer') return;

  const buzzerEl =
    document.getElementById(id);

  if(buzzerEl){
    buzzerEl.classList.remove('on');
  }

});
    
    delete componentState[el.id];
    el.remove();

    runSimulation();

    if (el.id.startsWith('arduino')) circuit.arduino = false;
    if (el.id.startsWith('sensor')) circuit.sensor = false;
    if (el.id.startsWith('led')) circuit.led = false;

    document.getElementById('properties-panel').classList.add('hidden');
  });
}


// ДОДАВАННЯ КОМПОНЕНТІВ
function addComponent(type) {
  const uid = `${type}-${componentCounter++}`;
  const el = document.createElement('div');
  el.className = 'component';
  el.classList.add(type);
  el.id = uid;
  el.style.left = '20px';
  el.style.top = '20px';

if (type === 'arduino-uno') {
  el.classList.add('arduino');

el.innerHTML = `
  <div class="arduino-board">
    
    <div class="arduino-top">
      <div class="pin digital" id="${uid}-d13">D13</div>
      <div class="pin digital" id="${uid}-d12">D12</div>
      <div class="pin digital" id="${uid}-d11">D11</div>
      <div class="pin digital" id="${uid}-d10">D10</div>
      <div class="pin digital" id="${uid}-d9">D9</div>
      <div class="pin digital" id="${uid}-d8">D8</div>
      <div class="pin digital" id="${uid}-d7">D7</div>
      <div class="pin digital" id="${uid}-d6">D6</div>
      <div class="pin digital" id="${uid}-d5">D5</div>
      <div class="pin digital" id="${uid}-d4">D4</div>
      <div class="pin digital" id="${uid}-d3">D3</div>
      <div class="pin digital" id="${uid}-d2">D2</div>
    </div>

    <div class="arduino-center">
      <div class="arduino-label">ARDUINO UNO R3</div>
    </div>

    <div class="arduino-bottom">
      <div class="pin power" id="${uid}-5v">5V</div>
      <div class="pin power" id="${uid}-gnd">GND</div>

      <div class="pin analog" id="${uid}-a0">A0</div>
      <div class="pin analog" id="${uid}-a1">A1</div>
      <div class="pin analog" id="${uid}-a2">A2</div>
      <div class="pin analog" id="${uid}-a3">A3</div>
      <div class="pin analog" id="${uid}-a4">A4</div>
      <div class="pin analog" id="${uid}-a5">A5</div>
    </div>

  </div>
`;

  componentState[uid] = {

  type: 'arduino-uno',

  title: 'Arduino Uno R3',

  description:
    'Мікроконтролерна плата для керування компонентами.',

  connection:
    '5V → живлення, GND → земля, Digital/Analog → сигнали',

  pins: {},

  power: {
    vcc: false,
    gnd: false
  }

};
}


if (type === 'resistor') {
  el.innerHTML = `
    <div class="resistor-body">
      <span class="band band-1"></span>
      <span class="band band-2"></span>
      <span class="band band-3"></span>
      <span class="band band-4"></span>
    </div>
    <div class="pin left" id="${uid}-left"></div>
    <div class="pin right" id="${uid}-right"></div>
  `;

  componentState[uid] = {

  type: 'resistor',

  title: 'Resistor',

  description:
    'Резистор обмежує струм у схемі.',

  connection:
    'Використовується послідовно з LED.',

  resistance: 220,

bands: [
  '#e53935',
  '#e53935',
  '#6d4c41',
  '#fbc02d'
]

};
}


if (type === 'breadboard') {

  el.classList.add('breadboard');

  el.innerHTML = `


    <div class="breadboard-rail plus">

      ${Array.from({length:30}, (_,i) => 
        `<div class="pin breadboard-hole" id="${uid}-plus-${i}"></div>`
      ).join('')}

    </div>

    <div class="breadboard-rail minus">

      ${Array.from({length:30}, (_,i) => 
        `<div class="pin breadboard-hole" id="${uid}-minus-${i}"></div>`
      ).join('')}

    </div>


    <div class="breadboard-center">

      ${Array.from({length:10}, (_,row) => `

        <div class="breadboard-row">

          ${Array.from({length:30}, (_,col) => {

            const index = col * 10 + row;

            return `
              <div
                class="pin breadboard-hole"
                id="${uid}-hole-${index}">
              </div>
            `;

          }).join('')}

        </div>

      `).join('')}

    </div>


    <div class="breadboard-rail bottom-plus">

      ${Array.from({length:30}, (_,i) => 
        `<div class="pin breadboard-hole" id="${uid}-bottom-plus-${i}"></div>`
      ).join('')}

    </div>

    <div class="breadboard-rail bottom-minus">

      ${Array.from({length:30}, (_,i) => 
        `<div class="pin breadboard-hole" id="${uid}-bottom-minus-${i}"></div>`
      ).join('')}

    </div>

  `;

  componentState[uid] = {

  type: 'breadboard',

  title: 'Breadboard',

  description:
    'Макетна плата для створення схем без пайки.',

  connection:
    'Plus rail → 5V, Minus rail → GND'

};

}


if (type === 'button') {
  el.classList.add('button');

  el.innerHTML = `
    <div class="button-body"></div>

    <div class="button-pins top">
      <div class="pin button-pin" id="${uid}-tl"></div>
      <div class="pin button-pin" id="${uid}-tr"></div>
    </div>

    <div class="button-pins bottom">
      <div class="pin button-pin" id="${uid}-bl"></div>
      <div class="pin button-pin" id="${uid}-br"></div>
    </div>
  `;

  componentState[uid] = {

  type: 'button',

  title: 'Push Button',

  description:
    'Кнопка для тимчасового замикання кола.',

  connection:
    'Одна сторона → живлення, інша → компонент',

  pressed: false,

  pins: {
    tl: false,
    tr: false,
    bl: false,
    br: false
  }

};

  const body = el.querySelector('.button-body');

body.addEventListener('click', (e) => {

  e.stopPropagation();

  componentState[uid].pressed =
    !componentState[uid].pressed;

  el.classList.toggle(
    'pressed',
    componentState[uid].pressed
  );

  runSimulation();

});
}


if (type === 'toggle') {
  el.classList.add('toggle-switch');

  el.innerHTML = `
    <div class="toggle-body">
      <div class="toggle-lever"></div>
    </div>

    <div class="toggle-pins">
      <div class="pin toggle-pin" id="${uid}-com">COM</div>
      <div class="pin toggle-pin" id="${uid}-on">ON</div>
    </div>
  `;

  componentState[uid] = {

  type: 'toggle',

  title: 'Toggle Switch',

  description:
    'Перемикач для замикання та розмикання кола.',

  connection:
    'COM → живлення, ON → компонент',

  state: false,

  pins: {
    com: false,
    on: false
  }

};

  const lever = el.querySelector('.toggle-body');

  lever.addEventListener('click', (e) => {

    e.stopPropagation();

    componentState[uid].state =
      !componentState[uid].state;

    el.classList.toggle(
      'on',
      componentState[uid].state
    );

    runSimulation();

  });

}


if (type === 'potentiometer') {
  el.classList.add('potentiometer');  

  el.innerHTML = `
    <div class="pot-body">
      <div class="pot-scale"></div>
      <div class="pot-knob"></div>
      <div class="pot-value">512</div>
    </div>

    <div class="pins">
      <div class="pin gnd"
  id="${uid}:left">
</div>

<div class="pin signal"
  id="${uid}:middle">
</div>

<div class="pin power"
  id="${uid}:right">
</div>
    </div>
  `;

  componentState[uid] = {

  type: 'potentiometer',

  title: 'Potentiometer',

  description:
    'Змінний резистор для analog керування.',

  connection:
    'Left → GND, Middle → A0, Right → 5V',

  value: 512,

  pins: {
    left: false,
    middle: false,
    right: false
  }

};

  const knob = el.querySelector('.pot-knob');

const valueText =
  el.querySelector('.pot-value');

let angle = -40;


knob.addEventListener('mousedown', (e) => {

  e.stopPropagation();
  e.preventDefault();

  const rect =
  el.querySelector('.pot-body')
    .getBoundingClientRect();

const centerX =
  rect.left + rect.width / 2;

const centerY =
  rect.top + rect.height / 2;


function rotate(event){

  const dx =
    event.clientX - centerX;

  const dy =
    event.clientY - centerY;


  let newAngle =
    Math.atan2(dy, dx) * 180 / Math.PI + 90;


  // normalize
  if(newAngle > 180){
    newAngle -= 360;
  }


  // limits
  if(newAngle < -135){
    newAngle = -135;
  }

  if(newAngle > 135){
    newAngle = 135;
  }


  angle = newAngle;


  knob.style.transform =
    `translate(-50%, -100%) rotate(${angle}deg)`;


  // angle -> value
  const normalized =
    (angle + 135) / 270;

  componentState[uid].value =
    Math.round(normalized * 1023);

    if(simulationRunning){
  runSimulation();
}

  valueText.textContent =
    componentState[uid].value;


  runSimulation();

}

  
  function stopRotate(){

    document.removeEventListener(
      'mousemove',
      rotate
    );

    document.removeEventListener(
      'mouseup',
      stopRotate
    );

  }


  document.addEventListener(
    'mousemove',
    rotate
  );

  document.addEventListener(
    'mouseup',
    stopRotate
  );

});
}


 if (type === 'hc-sr04') {

  el.classList.add('hc-sr04');

  el.innerHTML = `

  <div class="hc-sr04-cone"></div>

    <div class="ultra-object"></div>

    <div class="hc-sr04-board">

      <div class="hc-sr04-top">
        <div class="hc-sr04-eye left"></div>
        <div class="hc-sr04-eye right"></div>
      </div>

      <div class="hc-sr04-label">
        HC-SR04
      </div>

      <div class="distance-text">
        20 cm
      </div>

      <div class="hc-sr04-pins">

        <div class="pin powersensor" id="${uid}:vcc">
          VCC
        </div>

        <div class="pin digital" id="${uid}:trig">
          TRIG
        </div>

        <div class="pin digital" id="${uid}:echo">
          ECHO
        </div>

        <div class="pin powersensor" id="${uid}:gnd">
          GND
        </div>

      </div>

    </div>
  `;

  componentState[uid] = {

  type: 'hc-sr04',

  title: 'HC-SR04',

  description:
    'Ультразвуковий сенсор для вимірювання відстані.',

  connection:
    'VCC → 5V, GND → GND, TRIG/ECHO → Digital pins',

  distance: 20,

  pins: {
    trig: false,
    echo: false,
    vcc: false,
    gnd: false
  }

};

  const distanceText =
    el.querySelector('.distance-text');

    const object =
  el.querySelector('.ultra-object');

  interact(object).draggable({

  listeners: {

    move(event){

      event.preventDefault();

      const left =
        parseFloat(
          object.dataset.left || 0
        );

      const top =
        parseFloat(
          object.dataset.top || -90
        );


      let newLeft =
        left + event.dx;

      let newTop =
        top + event.dy;


      if(newLeft < -120){
  newLeft = -120;
}

if(newLeft > 120){
  newLeft = 120;
}


if(newTop < -240){
  newTop = -240;
}

if(newTop > -35){
  newTop = -35;
}


      object.dataset.left =
        newLeft;

      object.dataset.top =
        newTop;


      object.style.left =
        `calc(50% + ${newLeft}px)`;


      object.style.top =
        `${newTop}px`;


      const distance =
        Math.round(
          Math.sqrt(
            newLeft * newLeft +
            newTop * newTop
          )
        );


      componentState[uid].distance =
        distance;


      distanceText.textContent =
        `${distance} cm`;

    }

  }

});

}


if (type === 'ldr') {

  el.classList.add('ldr');

  el.innerHTML = `

    <div class="ldr-body">

      <div class="ldr-track t1"></div>
      <div class="ldr-track t2"></div>
      <div class="ldr-track t3"></div>

      <div class="ldr-dot left"></div>
      <div class="ldr-dot right"></div>

    </div>

    <div class="ldr-value">
      Light: 500
    </div>


    <div class="ldr-legs">

      <div class="pin"
        id="${uid}:a">
        A
      </div>

      <div class="pin"
        id="${uid}:b">
        B
      </div>

    </div>
  `;


  componentState[uid] = {

  type: 'ldr',

  title: 'Photoresistor',

  description:
    'Сенсор освітлення (LDR).',

  connection:
    '5V → A/B, A0 → B/A',

  light: 500,

  pins: {
    a: false,
    b: false
  }

};


  const valueText =
    el.querySelector('.ldr-value');


  el.addEventListener('wheel', (e) => {

    e.preventDefault();

    let value =
      componentState[uid].light;


    value +=
      e.deltaY > 0
      ? -40
      : 40;


    if(value < 0){
      value = 0;
    }

    if(value > 1023){
      value = 1023;
    }


    componentState[uid].light =
      value;

      if(simulationRunning){
  runSimulation();
}


    valueText.textContent =
      `Light: ${value}`;



  });

}


if (type === 'temp') {

  el.classList.add('temp');

  el.innerHTML = `

    <div class="temp-body">

      <span>TMP</span>

      <div class="temp-value">
        24°C
      </div>

    </div>

    <div class="temp-legs">

      <div class="pin left vcc"
        id="${uid}:vcc">
      </div>

      <div class="pin mid out"
        id="${uid}:out">
      </div>

      <div class="pin right gnd"
        id="${uid}:gnd">
      </div>

    </div>
  `;


  componentState[uid] = {

  type: 'temp',

  title: 'Temperature Sensor',

  description:
    'Сенсор для вимірювання температури.',

  connection:
    'VCC → 5V, SIG → A0, GND → GND',

  temperature: 24,

  pins: {
    vcc: false,
    gnd: false,
    sig: false
  }

};


  const valueText =
    el.querySelector('.temp-value');


  el.addEventListener('wheel', (e) => {

    e.preventDefault();

    let temp =
      componentState[uid].temperature;


    temp +=
      e.deltaY > 0
      ? -1
      : 1;


    if(temp < -20){
      temp = -20;
    }

    if(temp > 120){
      temp = 120;
    }


    componentState[uid].temperature =
      temp;


    valueText.textContent =
      `${temp}°C`;


    if(simulationRunning){
      runSimulation();
    }

  });

}


if (type === 'humidity') {

  el.classList.add('soil-sensor');

  el.innerHTML = `

    <div class="soil-head">

      <div class="soil-title">
        Soil<br>Moisture
      </div>

      <div class="humidity-value">
        50%
      </div>

      <div class="soil-pins">

        <div class="pin powerhumidity"
          id="${uid}:vcc">
          VCC
        </div>

        <div class="pin gnd"
          id="${uid}:gnd">
          GND
        </div>

        <div class="pin signal"
          id="${uid}:sig">
          SIG
        </div>

      </div>

    </div>

    <div class="soil-probes">

      <div class="probe"></div>
      <div class="probe"></div>

    </div>
  `;


  componentState[uid] = {

  type: 'humidity',

  title: 'Humidity Sensor',

  description:
    'Сенсор вологості повітря.',

  connection:
    'VCC → 5V, GND → GND, SIG → A0',

  humidity: 50,

  pins: {
    vcc: false,
    gnd: false,
    sig: false
  }

};


  const valueText =
    el.querySelector('.humidity-value');


  el.addEventListener('wheel', (e) => {

    e.preventDefault();

    let value =
      componentState[uid].humidity;


    value +=
      e.deltaY > 0
      ? -5
      : 5;


    if(value < 0){
      value = 0;
    }

    if(value > 100){
      value = 100;
    }


    componentState[uid].humidity =
      value;


    valueText.textContent =
      `${value}%`;


    if(simulationRunning){
      runSimulation();
    }

  });

}


if (type === 'led') {
  el.classList.add('led');

  el.innerHTML = `
    <div class="led-body"></div>
    <div class="led-legs">
      <div class="pin led-pin anode" id="${uid}:anode">A</div>
      <div class="pin led-pin cathode" id="${uid}:cathode">K</div>
    </div>
  `;

  componentState[uid] = {

  type: 'led',

  title: 'LED',

  description:
    'Світлодіод для світлової індикації.',

  connection:
    'Anode → 5V/Digital, Cathode → GND',

  pins: {
    anode: false,
    cathode: false
  }

};

  circuit.led = true;
}


if (type === 'rgb-led') {
  el.classList.add('rgb-led');

  el.innerHTML = `
    <div class="rgb-led-cap">
      <div class="rgb-wires">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>

    <div class="rgb-led-pins">
      <div class="pin r" id="${uid}:r">R</div>
      <div class="pin c" id="${uid}:c">C</div>
      <div class="pin b" id="${uid}:b">B</div>
      <div class="pin g" id="${uid}:g">G</div>
    </div>
  `;

  componentState[uid] = {

  type: 'rgb-led',

  title: 'RGB LED',

  description:
    'RGB світлодіод з каналами Red, Green та Blue.',

  connection:
    'R/G/B → Digital pins, Common → GND',

  r: 0,
  g: 0,
  b: 0,

  pins: {
    r: false,
    g: false,
    b: false,
    c: false
  }

};
}


if (type === 'buzzer') {
  el.classList.add('buzzer');

  el.innerHTML = `
    <div class="buzzer-body">
      <div class="buzzer-hole"></div>
    </div>

    <div class="buzzer-pins">
      <div class="pin power" id="${uid}-plus">+</div>
      <div class="pin power" id="${uid}-minus">-</div>
    </div>
  `;

    componentState[uid] = {

  type: 'buzzer',

  title: 'Piezo Buzzer',

  description:
    'Piezo Buzzer використовується для звукових сигналів.',

  connection:
    'Plus → 5V/Digital, Minus → GND',

  pins: {
    plus: false,
    minus: false
  }

};
}


if (type === 'servo') {
  el.classList.add('servo');

  el.innerHTML = `
    <div class="servo-real">

    <div class="pin-group">
        <div class="pin power" id="${uid}:vcc"></div>
        <div class="pin gndpower" id="${uid}:gnd"></div>
        <div class="pin signal" id="${uid}:signal"></div>
      </div>

      <div class="servo-connector"></div>

      <div class="servo-wire">
        <div class="wire brown"></div>
        <div class="wire red"></div>
        <div class="wire orange"></div>
      </div>

      <div class="servo-body">

        <div class="servo-shaft"></div>

        <div class="servo-arm horizontal"></div>
        <div class="servo-arm vertical"></div>

        <div class="servo-bottom"></div>

      </div>
    </div>
  `;

  componentState[uid] = {

  type: 'servo',

  title: 'Servo Motor',

  description:
    'Servo використовується для точного обертання.',

  connection:
    'VCC → 5V, GND → GND, SIGNAL → D pin',

  angle: 0,

  pins: {
    vcc: false,
    gnd: false,
    signal: false
  }

};
}


if (type === 'dc-motor') {
  el.classList.add('dc-motor');

  el.innerHTML = `
    <div class="motor-body">

      <div class="motor-hole top"></div>
      <div class="motor-hole left"></div>
      <div class="motor-hole right"></div>

      <div class="motor-gear">

  <div class="blade blade1"></div>
  <div class="blade blade2"></div>

  <div class="gear-center"></div>

</div>

      <div class="motor-terminals">
        <div class="pin minus-motor" id="${uid}:minus">-</div>
        <div class="pin plus-motor" id="${uid}:plus">+</div>
      </div>
      

    </div>
  `;


componentState[uid] = {

  type: 'dc-motor',

  title: 'DC Motor',

  description:
    'Електродвигун постійного струму.',

  connection:
    'Plus → 5V, Minus → GND',

  speed: 0,

  pins: {
    plus: false,
    minus: false
  }

};
}

  workspace.appendChild(el);


  el.addEventListener('click', (e) => {
    e.stopPropagation();
    selectElement(el);
  });

  // ===== DRAG =====
  interact(el).draggable({
    ignoreFrom: '.pin, .pot-knob',
    modifiers: [
      interact.modifiers.restrictRect({
        restriction: workspace,
        endOnly: true
      })
    ],
    onmove(event) {
      const left = parseFloat(el.style.left) || 0;
      const top  = parseFloat(el.style.top)  || 0;
      el.style.left = (left + event.dx) + 'px';
      el.style.top  = (top  + event.dy) + 'px';
      instance.repaintEverything();
    }
  });

  enableDelete(el);

  // ===== jsPlumb pins =====
  instance.makeSource(el.querySelectorAll('.pin'), {
    anchor: 'Continuous',
    maxConnections: -1,
    connector: ['Bezier', { curviness: 60 }]
  });

  instance.makeTarget(el.querySelectorAll('.pin'), {
    anchor: 'Continuous',
    allowLoopback: false
  });
}

// ===== ПАНЕЛЬ ВЛАСТИВОСТЕЙ =====
function selectElement(el) {
  selectedElement = el;
  renderProperties(el);
}

function renderProperties(el) {
  const panel = document.getElementById('properties-panel');
  const content = document.getElementById('properties-content');
  const state = componentState[el.id];

  panel.classList.remove('hidden');

  if (state.type === 'sensor') {
    content.innerHTML = `
      <label>
        Відстань (см):
        <input type="number" id="prop-distance" value="${state.distance}">
      </label>
    `;
    document.getElementById('prop-distance').oninput = (e) => {
      state.distance = Number(e.target.value);
    };
  }

  if(state.type === 'arduino-uno'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}

  if(state.type === 'led'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}

  if(state.type === 'resistor'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>
    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>
    <label>
      Опір (Ω)

      <select id="prop-resistance">

        <option value="220">
          220Ω
        </option>

        <option value="1000">
          1kΩ
        </option>

        <option value="10000">
          10kΩ
        </option>

        <option value="100000">
          100kΩ
        </option>

      </select>
    </label>
  `;


  const select =
    document.getElementById(
      'prop-resistance'
    );


  select.value =
    state.resistance;


  select.onchange = (e) => {

  state.resistance =
    Number(e.target.value);

    if(simulationRunning){

  runSimulation();

}

  // COLOR

  if(state.resistance === 220){

    state.bands = [
  '#e53935',
  '#e53935',
  '#6d4c41',
  '#fbc02d'
];

  }


  if(state.resistance === 1000){

    state.bands = [
  '#6d4c41',
  '#000000',
  '#e53935',
  '#fbc02d'
];

  }


  if(state.resistance === 10000){

    state.bands = [
  '#6d4c41',
  '#000000',
  '#ff9800',
  '#fbc02d'
];

  }


  if(state.resistance === 100000){

    state.bands = [
  '#6d4c41',
  '#000000',
  '#fbc02d',
  '#fbc02d'
];

  }


  const resistor =
    document.getElementById(el.id);


  if(resistor){

    resistor.querySelector('.band-1')
      .style.background =
        state.bands[0];

    resistor.querySelector('.band-2')
      .style.background =
        state.bands[1];

    resistor.querySelector('.band-3')
      .style.background =
        state.bands[2];

        resistor.querySelector('.band-4')
  .style.background =
    state.bands[3];

  }

};

}

if(state.type === 'rgb-led'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}

if(state.type === 'potentiometer'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>Value:</b>
      ${state.value}
    </p>

  `;

}

if(state.type === 'servo'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>
  `;

}

if(state.type === 'hc-sr04'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>Distance:</b>
      ${state.distance} cm
    </p>

  `;

}

if(state.type === 'ldr'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>Light:</b>
      ${state.light}
    </p>

  `;

}


if(state.type === 'humidity'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>Humidity:</b>
      ${state.humidity}%
    </p>

  `;

}


if(state.type === 'buzzer'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}


if(state.type === 'dc-motor'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}

if(state.type === 'toggle'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>State:</b>
      ${state.state ? 'ON' : 'OFF'}
    </p>

  `;

}

if(state.type === 'button'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}


if(state.type === 'breadboard'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

  `;

}

if(state.type === 'temp'){

  content.innerHTML = `

    <h4>
      ${state.title}
    </h4>

    <p>
      ${state.description}
    </p>

    <p>
      <b>Підключення:</b>
      <br>
      ${state.connection}
    </p>

    <p>
      <b>Temperature:</b>
      ${state.temperature}°C
    </p>

  `;

}

}

workspace.addEventListener('click', () => {
  selectedElement = null;
  document.getElementById('properties-panel').classList.add('hidden');
});


// CIRCUIT PARSER

function parsePinId(pinId){
  if(!pinId) return null;
  if(pinId.includes("-hole-")){

    const parts = pinId.split("-hole-");

    return {
      componentId: parts[0],
      pin: `hole-${parts[1]}`
    };

  }

  if(pinId.includes("-plus-")){

    const parts = pinId.split("-plus-");

    return {
      componentId: parts[0],
      pin: `plus-${parts[1]}`
    };

  }
  if(pinId.includes("-minus-")){

    const parts = pinId.split("-minus-");

    return {
      componentId: parts[0],
      pin: `minus-${parts[1]}`
    };

  }
  let separator = "-";

if(pinId.includes(":")){
  separator = ":";
}
const lastIndex =
  pinId.lastIndexOf(separator);

const componentId =
  pinId.substring(0, lastIndex);

const pin =
  pinId.substring(lastIndex + 1);

  return {
    componentId,
    pin
  };
}

function parseConnections(jsPlumbConnections){

  const wires = []

  jsPlumbConnections.forEach(conn => {

    const source = parsePinId(conn.sourceId)
    const target = parsePinId(conn.targetId)

    if(!source || !target) return

    wires.push({
      from: source,
      to: target
    })

  })

  return wires
}


function buildGraph(wires){

  const graph = {}

  wires.forEach(w => {

    const fromKey = `${w.from.componentId}:${w.from.pin}`
    const toKey   = `${w.to.componentId}:${w.to.pin}`

    if(!graph[fromKey]) graph[fromKey] = []
    if(!graph[toKey])   graph[toKey]   = []

    graph[fromKey].push(toKey)
    graph[toKey].push(fromKey)

  })

  return graph
}

function buildCircuitModel(){

  const jsPlumbConnections = instance.getAllConnections()

  const wires = parseConnections(jsPlumbConnections)

  const graph = buildGraph(wires)

  enhanceBreadboardConnections(graph);
  enhanceComponentConnections(graph);

const circuit = {
  wires,
  graph,
  components: componentState,
  signals: {}
};

// СИГНАЛИ ARDUINO

Object.keys(componentState).forEach(id => {

  const comp = componentState[id];

  if(comp.type === 'arduino-uno'){

    circuit.signals[`${id}:5v`] = 1;
    circuit.signals[`${id}:gnd`] = 0;


    for(let i = 2; i <= 13; i++){

      circuit.signals[`${id}:d${i}`] = 1;

    }


for(let i = 0; i <= 5; i++){

  circuit.signals[`${id}:a${i}`] = 1;

}

  }

});

// ПОШИРЕННЯ СИГНАЛІВ ПО СХЕМІ

propagateSignals(circuit);


return circuit;

}


function enhanceBreadboardConnections(graph){

  Object.keys(componentState).forEach(id => {

    const comp = componentState[id];

    if(comp.type !== 'breadboard') return;


    // PLUS РЕЙКА

    for(let i = 0; i < 30; i++){

      const a = `${id}:plus-${i}`;

      if(!graph[a]) graph[a] = [];

      for(let j = 0; j < 30; j++){

        if(i === j) continue;

        const b = `${id}:plus-${j}`;

        if(!graph[b]) graph[b] = [];

        if(!graph[a].includes(b)){
          graph[a].push(b);
        }

        if(!graph[b].includes(a)){
          graph[b].push(a);
        }

      }

    }


    // MINUS РЕЙКА

    for(let i = 0; i < 30; i++){

      const a = `${id}:minus-${i}`;

      if(!graph[a]) graph[a] = [];

      for(let j = 0; j < 30; j++){

        if(i === j) continue;

        const b = `${id}:minus-${j}`;

        if(!graph[b]) graph[b] = [];

        if(!graph[a].includes(b)){
          graph[a].push(b);
        }

        if(!graph[b].includes(a)){
          graph[b].push(a);
        }

      }

    }


    // ЦЕНТРАЛЬНА ЧАСТИНА
    for(let col = 0; col < 30; col++){

      const topGroup = [];

      for(let row = 0; row < 5; row++){

        topGroup.push(col * 10 + row);

      }

      const bottomGroup = [];

      for(let row = 5; row < 10; row++){

        bottomGroup.push(col * 10 + row);

      }

      [topGroup, bottomGroup].forEach(group => {

        for(let i = 0; i < group.length; i++){

          for(let j = 0; j < group.length; j++){

            if(i === j) continue;

            const a = `${id}:hole-${group[i]}`;
            const b = `${id}:hole-${group[j]}`;

            if(!graph[a]) graph[a] = [];
            if(!graph[b]) graph[b] = [];

            if(!graph[a].includes(b)){
              graph[a].push(b);
            }

            if(!graph[b].includes(a)){
              graph[b].push(a);
            }

          }

        }

      });

    }

  });

}


function enhanceComponentConnections(graph){

  Object.keys(componentState).forEach(id => {

    const comp = componentState[id];


    // RESISTOR


    if(comp.type === 'resistor'){

      const left = `${id}:left`;
      const right = `${id}:right`;

      if(!graph[left]) graph[left] = [];
      if(!graph[right]) graph[right] = [];

      if(!graph[left].includes(right)){
        graph[left].push(right);
      }

      if(!graph[right].includes(left)){
        graph[right].push(left);
      }

    }


    // BUTTON


    if(comp.type === 'button' && comp.pressed){

      const tl = `${id}:tl`;
      const tr = `${id}:tr`;

      const bl = `${id}:bl`;
      const br = `${id}:br`;

      [
        [tl, bl],
        [tr, br]
      ].forEach(([a,b]) => {

        if(!graph[a]) graph[a] = [];
        if(!graph[b]) graph[b] = [];

        if(!graph[a].includes(b)){
          graph[a].push(b);
        }

        if(!graph[b].includes(a)){
          graph[b].push(a);
        }

      });

    }

// TOGGLE SWITCH

// TOGGLE SWITCH

if(comp.type === 'toggle' && comp.state){

  const com = `${id}:com`;
  const on  = `${id}:on`;

  if(!graph[com]) graph[com] = [];
  if(!graph[on]) graph[on] = [];

  const powerPins = [];

  Object.keys(componentState).forEach(cid => {

    const c = componentState[cid];

    if(c.type !== 'arduino-uno') return;

    powerPins.push(`${cid}:5v`);

    for(let i = 2; i <= 13; i++){
      powerPins.push(`${cid}:d${i}`);
    }

  });

  const comToPower =
    powerPins.some(pin =>
      hasPath(graph, com, pin)
    );

  const onToPower =
    powerPins.some(pin =>
      hasPath(graph, on, pin)
    );

  if(comToPower && !onToPower){

    if(!graph[com].includes(on)){
      graph[com].push(on);
    }

    if(!graph[on].includes(com)){
      graph[on].push(com);
    }

  } else {

    simulationErrors.push(
      `❌ Toggle Switch ${id}: COM має бути підключений до живлення`
    );

  }

}



// BREADBOARD


if(comp.type === 'breadboard'){


  for(let col = 0; col < 30; col++){

    const group = [];

    for(let row = 0; row < 5; row++){

      const index =
        col * 10 + row;

      group.push(
        `${id}-hole-${index}`
      );

    }

    for(let i = 0; i < group.length; i++){

      for(let j = i + 1; j < group.length; j++){

        const a = group[i];
        const b = group[j];

        if(!graph[a]) graph[a] = [];
        if(!graph[b]) graph[b] = [];

        if(!graph[a].includes(b)){
          graph[a].push(b);
        }

        if(!graph[b].includes(a)){
          graph[b].push(a);
        }

      }

    }

  }


  for(let col = 0; col < 30; col++){

    const group = [];

    for(let row = 5; row < 10; row++){

      const index =
        col * 10 + row;

      group.push(
        `${id}-hole-${index}`
      );

    }

    for(let i = 0; i < group.length; i++){

      for(let j = i + 1; j < group.length; j++){

        const a = group[i];
        const b = group[j];

        if(!graph[a]) graph[a] = [];
        if(!graph[b]) graph[b] = [];

        if(!graph[a].includes(b)){
          graph[a].push(b);
        }

        if(!graph[b].includes(a)){
          graph[b].push(a);
        }

      }

    }

  }

}



  });

}


function propagateSignals(circuit) {

  const visited = new Set();
  const stack = Object.keys(circuit.signals);

  while (stack.length) {
    const node = stack.pop();

    if (visited.has(node)) continue;
    visited.add(node);

    const neighbors = circuit.graph[node] || [];

    neighbors.forEach(n => {

      if (!(n in circuit.signals)) {
        circuit.signals[n] = circuit.signals[node];
        stack.push(n);
      }

    });

  }

}


function startBuzzerSound(){

  if(buzzerOscillator) return;

  buzzerAudio =
    new AudioContext();

  buzzerOscillator =
    buzzerAudio.createOscillator();

  buzzerOscillator.type = 'square';

  buzzerOscillator.frequency.value = 800;

  buzzerOscillator.connect(
    buzzerAudio.destination
  );

  buzzerOscillator.start();

}


function stopBuzzerSound(){

  if(!buzzerOscillator) return;

  buzzerOscillator.stop();

  buzzerOscillator.disconnect();

  buzzerOscillator = null;

}


function resetComponentVisuals() {
  Object.keys(componentState).forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;

    el.classList.remove('active');

if (componentState[id].type === 'toggle') {
  el.classList.toggle('on', componentState[id].state);
} else {
  el.classList.remove('on');
}

    if (componentState[id].type === 'led') {
      const ledBody = el.querySelector('.led-body');

      if (ledBody) {
        ledBody.style.boxShadow = 'none';
        ledBody.style.opacity = '1';
        ledBody.style.filter = '';
      }
    }

    if (componentState[id].type === 'rgb-led') {
      const cap = el.querySelector('.rgb-led-cap');

      if (cap) {
        cap.style.boxShadow = '';
        cap.style.background = '';
      }
    }

    if (componentState[id].type === 'ldr') {
      const body = el.querySelector('.ldr-body');

      if (body) {
        body.style.boxShadow = '';
      }
    }
  });
}


// ===== ЛОГІКА ЕЛЕМЕНТІВ =====
function hasShortCircuit(groups, anodeKey, cathodeKey){
  return groups.some(group =>
    group.includes(anodeKey) &&
    group.includes(cathodeKey)
  );
}


function analyzeCircuit(groups) {

  return {
    hasShort: (a, b) => groups.some(g => g.includes(a) && g.includes(b)),

    groupOf: (key) => groups.find(g => g.includes(key)) || [],

    hasPower: (group) => group.some(n =>
      n.includes(":5v") || (typeof n === "string" && /:d\d+/.test(n))
    ),

    hasGround: (group) => group.some(n =>
      n.includes(":gnd")
    ),

    hasAnalog: (group) => group.some(n =>
      typeof n === "string" && /:a\d+/.test(n)
    )
  };
}


function hasPath(graph, start, target){

  const visited = new Set();
  const stack = [start];

  while(stack.length){

    const node = stack.pop();

    if(node === target){
      return true;
    }

    if(visited.has(node)) continue;

    visited.add(node);

    const neighbors = graph[node] || [];

    neighbors.forEach(n => {

      if(!visited.has(n)){
        stack.push(n);
      }

    });

  }

  return false;
}


function runSimulation() {

  if (!simulationRunning) return;

  simulationErrors = [];

  resetComponentVisuals();

  const circuit = buildCircuitModel();


  if (!circuit.graph || Object.keys(circuit.graph).length === 0) {
    output.textContent = "Схема не містить з'єднань";
    return;
  }


  const hasArduino = Object.values(componentState)
    .some(c => c.type === 'arduino-uno');

  if (!hasArduino) {
    output.textContent = "❌ Немає Arduino";
    return;
  }

  const potentiometerResult =
    simulatePotentiometer(circuit);

  const sensorResult =
    simulateHCSR04(circuit);

  const ledResult =
    simulateLED(circuit);

  const buzzerResult =
    simulateBuzzer(circuit);

  const servoResult =
    simulateServo(circuit);

  const ldrResult =
    simulateLDR(circuit);

  const tempResult =
    simulateTempSensor(circuit);

  const humidityResult =
    simulateHumiditySensor(circuit);

  const motorResult =
    simulateDCMotor(circuit);

  const rgbResult =
    simulateRGBLED(circuit);


  const result =
    ledResult ||
    buzzerResult ||
    sensorResult ||
    servoResult ||
    ldrResult ||
    tempResult ||
    humidityResult ||
    motorResult ||
    rgbResult ||
    potentiometerResult;


  const hasOpenCircuit =
    Object.values(componentState)
      .some(c =>
        (c.type === 'button' && !c.pressed)
        ||
        (c.type === 'toggle' && !c.state)
      );


  if (simulationErrors.length && !hasOpenCircuit) {

    output.innerHTML =
      `
        ⚠ Є помилки:<br><br>
        ${simulationErrors.join('<br>')}
      `;

  } else if (result) {

    output.textContent =
      "✅ Схема працює";

  } else {

    const hasPressedButton = Object.values(componentState)
      .some(c => c.type === 'button' && !c.pressed);

    const hasOffToggle = Object.values(componentState)
      .some(c => c.type === 'toggle' && !c.state);

    if (hasPressedButton || hasOffToggle) {

      output.textContent =
        "⏸ Схема розімкнута";

    } else {

      output.textContent =
        "❌ Неправильне підключення";
    }
  }
}


function simulatePotentiometer(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'potentiometer') return;

    const el =
      document.getElementById(id);


    const leftKey =
      `${id}:left`;

    const middleKey =
      `${id}:middle`;

    const rightKey =
      `${id}:right`;


   const leftGrounded =
  Object.keys(circuit.signals)
  .some(pin => {

    return (

      pin.includes(':gnd') &&

      hasPath(
        circuit.graph,
        leftKey,
        pin
      )

    );

  });

    const rightPowered =
  Object.keys(circuit.signals)
  .some(pin => {

    return (

      pin.includes(':5v') &&

      hasPath(
        circuit.graph,
        pin,
        rightKey
      )

    );

  });

    const middleAnalog =
  Object.keys(circuit.graph)
  .some(pin => {

    return (

      pin.match(/:a\d+/i) &&

      hasPath(
        circuit.graph,
        pin,
        middleKey
      )

    );

  });




    const leftToPower =
  Object.keys(circuit.signals)
  .some(pin => {

    return (

      pin.includes(':5v') &&

      hasPath(
        circuit.graph,
        pin,
        leftKey
      )

    );

  });

    const rightToGround =
  Object.keys(circuit.signals)
  .some(pin => {

    return (

      pin.includes(':gnd') &&

      hasPath(
        circuit.graph,
        pin,
        rightKey
      )

    );

  });


const hasAnyConnection =

  circuit.graph[leftKey]?.length > 0

  ||

  circuit.graph[middleKey]?.length > 0

  ||

  circuit.graph[rightKey]?.length > 0;

    const valid =

      leftGrounded &&
      rightPowered &&
      middleAnalog &&

      !leftToPower &&
      !rightToGround;


    if(valid){

      el.classList.add('active');

      working = true;

    } else {

  if(hasAnyConnection){

    simulationErrors.push(
      `❌ Potentiometer ${id}: неправильне підключення`
    );

  }

  el.classList.remove('active');

}

  });

  return working;

}


function simulateHCSR04(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp = componentState[id];

    if(comp.type !== 'hc-sr04') return;

    const el =
      document.getElementById(id);


    const vccKey =
      `${id}:vcc`;

    const gndKey =
      `${id}:gnd`;

    const trigKey =
      `${id}:trig`;

    const echoKey =
      `${id}:echo`;


    const hasVCC =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 1 &&
          hasPath(
            circuit.graph,
            pin,
            vccKey
          )
        );

      });


    const hasGND =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 0 &&
          hasPath(
            circuit.graph,
            gndKey,
            pin
          )
        );

      });


    const hasTrigger =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          hasPath(
            circuit.graph,
            pin,
            trigKey
          )
        );

      });


    const hasEcho =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          hasPath(
            circuit.graph,
            pin,
            echoKey
          )
        );

      });


    const echoConnectedToPower =
  Object.keys(circuit.signals)
  .some(pin => {

    return (

      (
        pin.includes(":5v")
      )

      &&

      hasPath(
        circuit.graph,
        pin,
        echoKey
      )

    );

  });



    const vccConnectedToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 0 &&
          hasPath(
            circuit.graph,
            pin,
            vccKey
          )
        );

      });


    const gndConnectedToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 1 &&
          hasPath(
            circuit.graph,
            pin,
            gndKey
          )
        );

      });

    const valid =

  hasVCC &&
  hasGND &&
  hasTrigger &&
  hasEcho &&

  !vccConnectedToGround &&
  !gndConnectedToPower &&
  !echoConnectedToPower;


    if(valid){

      el.classList.add('active');

      working = true;

    } else {

simulationErrors.push(
  `❌ HC-SR04 ${id}: неправильне підключення`
);

      el.classList.remove('active');

    }

  });

  return working;

}


function simulateLDR(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'ldr') return;

    const el =
      document.getElementById(id);


    const aKey =
      `${id}:a`;

    const bKey =
      `${id}:b`;



    // NORMAL CONNECTIONS


    const aToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.includes(':5v') &&

          hasPath(
            circuit.graph,
            pin,
            aKey
          )

        );

      });


    const bToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.includes(':5v') &&

          hasPath(
            circuit.graph,
            pin,
            bKey
          )

        );

      });


    const aToAnalog =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.match(/:a\d+/i) &&

          hasPath(
            circuit.graph,
            pin,
            aKey
          )

        );

      });


    const bToAnalog =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.match(/:a\d+/i) &&

          hasPath(
            circuit.graph,
            pin,
            bKey
          )

        );

      });


    const aToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.includes(':gnd') &&

          hasPath(
            circuit.graph,
            pin,
            aKey
          )

        );

      });


    const bToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.includes(':gnd') &&

          hasPath(
            circuit.graph,
            pin,
            bKey
          )

        );

      });



    const valid =

      (
        aToPower &&
        bToAnalog
      )

      ||

      (
        bToPower &&
        aToAnalog
      );


    const invalid =

      aToGround ||
      bToGround;


    const body =
  el.querySelector('.ldr-body');


if(valid && !invalid){

  el.classList.add('active');

  const glow =
    comp.light / 1023;


  body.style.boxShadow =

    `
      0 0 ${glow * 22}px
      rgba(255,220,80,${glow * .7}),

      inset 0 0 4px rgba(0,0,0,0.25)
    `;


  working = true;

} else {

  simulationErrors.push(
    `❌ Photoresistor ${id}: неправильне підключення`
  );

  el.classList.remove('active');

  body.style.boxShadow =
    `inset 0 0 4px rgba(0,0,0,0.25)`;

}

  });

  return working;

}


function simulateTempSensor(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'temp') return;

    const el =
      document.getElementById(id);


    const vccKey =
      `${id}:vcc`;

    const outKey =
      `${id}:out`;

    const gndKey =
      `${id}:gnd`;



    const hasVCC =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            vccKey
          )

        );

      });


    const hasGND =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            gndKey,
            pin
          )

        );

      });


    const hasOutput =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.match(/:a\d+/i) &&

          hasPath(
            circuit.graph,
            pin,
            outKey
          )

        );

      });

  
    const vccToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            pin,
            vccKey
          )

        );

      });


    const gndToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            gndKey
          )

        );

      });
  

    const valid =

      hasVCC &&
      hasGND &&
      hasOutput &&

      !vccToGround &&
      !gndToPower;


    if(valid){

      el.classList.add('active');

      const body =
  el.querySelector('.temp-body');


let glowColor =
  'rgba(255,80,60,.7)';


// cold
if(comp.temperature < 10){

  glowColor =
    'rgba(40,120,255,.8)';

}


// hot
if(comp.temperature > 40){

  glowColor =
    'rgba(255,80,60,.7)';

}



if(
  comp.temperature >= 10 &&
  comp.temperature <= 40
){

  glowColor =
    'rgba(255,255,255,.15)';

}


const glow =
  Math.abs(comp.temperature) / 120;


body.style.boxShadow =

  `
    0 0 ${glow * 24}px
    ${glowColor},

    inset 0 -4px 0 rgba(255,255,255,0.08),
    0 4px 8px rgba(0,0,0,0.35)
  `;


      working = true;

    } else {

      simulationErrors.push(
  `❌ Temperature Sensor ${id}: неправильне підключення`
    );

      el.classList.remove('active');

      const body =
        el.querySelector('.temp-body');

      body.style.boxShadow =

        `
          inset 0 -4px 0 rgba(255,255,255,0.08),
          0 4px 8px rgba(0,0,0,0.35)
        `;

    }

  });

  return working;

}


function simulateHumiditySensor(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'humidity') return;

    const el =
      document.getElementById(id);


    const vccKey =
      `${id}:vcc`;

    const gndKey =
      `${id}:gnd`;

    const sigKey =
      `${id}:sig`;

    const hasVCC =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            vccKey
          )

        );

      });


    const hasGND =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            gndKey,
            pin
          )

        );

      });


    const hasSignal =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          pin.match(/:a\d+/i) &&

          hasPath(
            circuit.graph,
            pin,
            sigKey
          )

        );

      });



    const vccToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            pin,
            vccKey
          )

        );

      });


    const gndToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            gndKey
          )

        );

      });


    const valid =

      hasVCC &&
      hasGND &&
      hasSignal &&

      !vccToGround &&
      !gndToPower;


    const probes =
      el.querySelectorAll('.probe');


    if(valid){

      el.classList.add('active');


      const humidity =
        comp.humidity / 100;


      probes.forEach(probe => {

        probe.style.boxShadow =

          `
            inset 0 0 ${humidity * 18}px
            rgba(80,180,255,.7),

            0 0 ${humidity * 12}px
            rgba(80,180,255,.6)
          `;

      });


      working = true;

    } else {

      simulationErrors.push(
  `❌ Humidity Sensor ${id}: неправильне підключення`
);

      el.classList.remove('active');


      probes.forEach(probe => {

        probe.style.boxShadow =
          `inset 0 0 0 rgba(0,0,0,0)`;

      });

    }

  });

  return working;

}


function simulateLED(circuit) {

  let isWorking = false;

  const groups = [];
  const visited = new Set();

  Object.keys(circuit.graph).forEach(start => {

    if (visited.has(start)) return;

    const stack = [start];
    const group = [];

    while (stack.length) {

      const node = stack.pop();

      if (visited.has(node)) continue;

      visited.add(node);

      group.push(node);

      const neighbors =
        circuit.graph[node] || [];

      neighbors.forEach(n => {

        if (!visited.has(n)) {
          stack.push(n);
        }

      });

    }

    groups.push(group);

  });

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'led') return;

    const el =
      document.getElementById(id);

    const anodeKey =
      `${id}:anode`;

    const cathodeKey =
      `${id}:cathode`;


      const isLedPowerPin = (pin) => {
  return (
    pin.includes(':5v') ||
    pin.match(/:d([2-9]|1[0-3])$/i)
  );
};

const isAnalogPin = (pin) => {
  return pin.match(/:a[0-5]$/i);
};

    const anodePowered =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      circuit.signals[pin] === 1 &&
      isLedPowerPin(pin) &&
      hasPath(
        circuit.graph,
        pin,
        anodeKey
      )
    );

  });

    const cathodeGrounded =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 0 &&
          hasPath(
            circuit.graph,
            cathodeKey,
            pin
          )
        );

      });

 const cathodeConnectedToPower =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      circuit.signals[pin] === 1 &&
      isLedPowerPin(pin) &&
      hasPath(
        circuit.graph,
        pin,
        cathodeKey
      )
    );

  });

    const anodeConnectedToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 0 &&
          hasPath(
            circuit.graph,
            pin,
            anodeKey
          )
        );

      });

      
      const cathodeConnectedToAnalog =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      isAnalogPin(pin) &&
      hasPath(
        circuit.graph,
        pin,
        cathodeKey
      )
    );

  });


const anodeConnectedToAnalog =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      isAnalogPin(pin) &&
      hasPath(
        circuit.graph,
        pin,
        anodeKey
      )
    );

  });

    let hasResistor = false;

    let brightnessMultiplier = 1;

    Object.keys(componentState).forEach(rid => {

      const r =
        componentState[rid];

      if(r.type !== 'resistor') return;

      const left =
        `${rid}:left`;

      const right =
        `${rid}:right`;


      const connected =

        hasPath(
          circuit.graph,
          anodeKey,
          left
        )

        ||

        hasPath(
          circuit.graph,
          anodeKey,
          right
        )

        ||

        hasPath(
          circuit.graph,
          cathodeKey,
          left
        )

        ||

        hasPath(
          circuit.graph,
          cathodeKey,
          right
        );


      if(!connected) return;


      hasResistor = true;


      if(r.resistance === 220){

        brightnessMultiplier = 1;

      }

      else if(r.resistance === 1000){

        brightnessMultiplier =  0.85;

      }

      else if(r.resistance === 10000){

        brightnessMultiplier = 0.5;

      }

      else if(r.resistance === 100000){

        brightnessMultiplier = 0.35;

      }

    });


    const valid =

  anodePowered &&
  cathodeGrounded &&
  !cathodeConnectedToPower &&
  !anodeConnectedToGround &&
  !cathodeConnectedToAnalog &&
  !anodeConnectedToAnalog;


    if(valid){

      el.classList.add('on');


      if(!hasResistor){

        simulationErrors.push(
          `⚠ LED ${id}: рекомендується резистор`
        );

      }



      let brightness = 1;

      let potentiometer = null;

      let potentiometerId = null;


      Object.keys(componentState).forEach(pid => {

        if(
          componentState[pid].type ===
          'potentiometer'
        ){

          potentiometer =
            componentState[pid];

          potentiometerId = pid;

        }

      });


      if(
        potentiometer &&
        document
          .getElementById(potentiometerId)
          ?.classList.contains('active')
      ){


        brightness =
  potentiometer.value / 1023;


if(brightness < 0.45){

  brightness = 0.45;

}

      }

      brightness *= brightnessMultiplier;

      const ledBody =
        el.querySelector('.led-body');


      if(ledBody){


ledBody.style.opacity =
  brightness;


if(brightness > 0.5){

  ledBody.style.boxShadow =

    `0 0 20px red`;

}

else{

  ledBody.style.boxShadow =

    `none`;

}

      }

      isWorking = true;

    } else {

      simulationErrors.push(
        `❌ LED ${id}: неправильне підключення`
      );

      el.classList.remove('on');


      const ledBody =
        el.querySelector('.led-body');


      if(ledBody){


ledBody.style.filter = ``;
    ledBody.style.boxShadow = `none`;
      }
    }

  });

  return isWorking;

}

function simulateRGBLED(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'rgb-led') return;

    const el =
      document.getElementById(id);


    const rKey =
      `${id}:r`;

    const gKey =
      `${id}:g`;

    const bKey =
      `${id}:b`;

    const cKey =
      `${id}:c`;
   

    const commonGrounded =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            cKey,
            pin
          )

        );

      });


    const redOn =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            rKey
          )

        );

      });


    const greenOn =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            gKey
          )

        );

      });

    const blueOn =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            bKey
          )

        );

      });

    const commonToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            cKey
          )

        );

      });


    const valid =

      commonGrounded &&
      !commonToPower;


    const cap =
      el.querySelector('.rgb-led-cap');


    if(valid){

      el.classList.add('active');


      const r =
        redOn ? 255 : 0;

      const g =
        greenOn ? 255 : 0;

      const b =
        blueOn ? 255 : 0;


if(r === 0 && g === 0 && b === 0){

  cap.style.background =
    `rgba(240,240,240,.55)`;


  cap.style.boxShadow =

    `
      inset -2px -2px 4px rgba(255,255,255,.7),
      inset 2px 2px 6px rgba(0,0,0,.35),
      0 4px 8px rgba(0,0,0,.3)
    `;


  return;

}
  
      if(r === 0 && g === 0 && b === 0){

  cap.style.background =
    `rgba(240,240,240,.55)`;

} else {


  cap.style.background =

    `rgba(${r},${g},${b},0.75)`;

}


      cap.style.boxShadow =

        `
          0 0 24px
          rgba(${r},${g},${b},0.8),

          inset -2px -2px 4px rgba(255,255,255,.7),
          inset 2px 2px 6px rgba(0,0,0,.35),
          0 4px 8px rgba(0,0,0,.3)
        `;


      if(redOn || greenOn || blueOn){
        working = true;
      }

    } else {

simulationErrors.push(
  `❌ RGB LED ${id}: неправильне підключення`
);

      el.classList.remove('on');
      el.classList.remove('active');

      cap.style.background =
        `rgba(240,240,240,.55)`;
        

      cap.style.boxShadow =

        `
          inset -2px -2px 4px rgba(255,255,255,.7),
          inset 2px 2px 6px rgba(0,0,0,.35),
          0 4px 8px rgba(0,0,0,.3)
        `;

    }

  });

  return working;

}


function simulateBuzzer(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp = componentState[id];

    if(comp.type !== 'buzzer') return;

    const el = document.getElementById(id);

    const plusKey = `${id}:plus`;
    const minusKey = `${id}:minus`;


    const plusPowered = Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 1 &&
          hasPath(circuit.graph, pin, plusKey)
        );

      });


    const minusGrounded = Object.keys(circuit.signals)
      .some(pin => {

        return (
          circuit.signals[pin] === 0 &&
          hasPath(circuit.graph, minusKey, pin)
        );

      });


const minusConnectedToPower =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      circuit.signals[pin] === 1 &&
      hasPath(circuit.graph, pin, minusKey)
    );

  });


const plusConnectedToGround =
  Object.keys(circuit.signals)
  .some(pin => {

    return (
      circuit.signals[pin] === 0 &&
      hasPath(circuit.graph, pin, plusKey)
    );

  });

      
    const valid =
  plusPowered &&
  minusGrounded &&
  !minusConnectedToPower &&
  !plusConnectedToGround;


    if(valid){

      el.classList.add('on');

      startBuzzerSound();

      working = true;

    } else {

simulationErrors.push(
    `❌ Piezo Buzzer ${id}: неправильне підключення`
  );
      
      el.classList.remove('on');

      stopBuzzerSound();

    }

  });

  return working;

}


function simulateServo(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp = componentState[id];

    if(comp.type !== 'servo') return;

    const el =
      document.getElementById(id);

    const vccKey =
      `${id}:vcc`;

    const gndKey =
      `${id}:gnd`;

    const signalKey =
      `${id}:signal`;


    function is5V(pin){
      return pin.includes(':5v');
    }

    function isGND(pin){
      return pin.includes(':gnd');
    }

    function isDigital(pin){
      return pin.match(/:d([2-9]|1[0-3])$/i);
    }

    function isAnalog(pin){
      return pin.match(/:a[0-5]$/i);
    }


    const hasVCC =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          is5V(pin) &&
          hasPath(
            circuit.graph,
            pin,
            vccKey
          )
        );
      });


    const hasGND =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          isGND(pin) &&
          hasPath(
            circuit.graph,
            gndKey,
            pin
          )
        );
      });


    const hasSignal =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          isDigital(pin) &&
          hasPath(
            circuit.graph,
            pin,
            signalKey
          )
        );
      });


    const vccConnectedWrong =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          (
            isGND(pin) ||
            isDigital(pin) ||
            isAnalog(pin)
          ) &&
          hasPath(
            circuit.graph,
            pin,
            vccKey
          )
        );
      });


    const gndConnectedWrong =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          (
            is5V(pin) ||
            isDigital(pin) ||
            isAnalog(pin)
          ) &&
          hasPath(
            circuit.graph,
            pin,
            gndKey
          )
        );
      });


    const signalConnectedWrong =
      Object.keys(circuit.signals)
      .some(pin => {
        return (
          (
            is5V(pin) ||
            isGND(pin) ||
            isAnalog(pin)
          ) &&
          hasPath(
            circuit.graph,
            pin,
            signalKey
          )
        );
      });


    const valid =
      hasVCC &&
      hasGND &&
      hasSignal &&

      !vccConnectedWrong &&
      !gndConnectedWrong &&
      !signalConnectedWrong;


    if(valid){

      el.classList.add('active');

      let potentiometer = null;
      let potentiometerId = null;

      Object.keys(componentState).forEach(pid => {

        if(componentState[pid].type === 'potentiometer'){

          potentiometer =
            componentState[pid];

          potentiometerId = pid;

        }

      });


      if(
        potentiometer &&
        document
          .getElementById(potentiometerId)
          ?.classList.contains('active')
      ){

        const angle =
          potentiometer.value / 1023 * 180;

        const horizontal =
          el.querySelector('.servo-arm.horizontal');

        const vertical =
          el.querySelector('.servo-arm.vertical');

        if(horizontal){
          horizontal.style.transform =
            `rotate(${angle}deg)`;
        }

        if(vertical){
          vertical.style.transform =
            `rotate(${angle}deg)`;
        }

      }

      working = true;

    } else {

      simulationErrors.push(
        `❌ Servo Motor ${id}: неправильне підключення`
      );

      el.classList.remove('active');

    }

  });

  return working;
}


function simulateDCMotor(circuit){

  let working = false;

  Object.keys(componentState).forEach(id => {

    const comp =
      componentState[id];

    if(comp.type !== 'dc-motor') return;

    const el =
      document.getElementById(id);


    const plusKey =
      `${id}:plus`;

    const minusKey =
      `${id}:minus`;





    const plusPowered =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            plusKey
          )

        );

      });


    const minusGrounded =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            minusKey,
            pin
          )

        );

      });



    const plusToGround =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 0 &&

          hasPath(
            circuit.graph,
            pin,
            plusKey
          )

        );

      });


    const minusToPower =
      Object.keys(circuit.signals)
      .some(pin => {

        return (

          circuit.signals[pin] === 1 &&

          hasPath(
            circuit.graph,
            pin,
            minusKey
          )

        );

      });



    const valid =

      plusPowered &&
      minusGrounded &&

      !plusToGround &&
      !minusToPower;


    if(valid){

      el.classList.add('active');

      working = true;

    } else {

      simulationErrors.push(
  `❌ DC Motor ${id}: неправильне підключення`
);

      el.classList.remove('active');

    }

  });

  return working;

}



document.getElementById('run').onclick = () => {

  simulationRunning = !simulationRunning;

  if(simulationRunning){

    document.getElementById('run').textContent = "⏹ Stop";
    output.textContent = "▶ Симуляція запущена";

    runSimulation();

  } else {

    document.getElementById('run').textContent = "▶ Run";

    output.textContent = "⏹ Симуляція зупинена";

    stopBuzzerSound();

Object.keys(componentState).forEach(id => {

  const el = document.getElementById(id);

  if(!el) return;

  el.classList.remove('on');
  el.classList.remove('active');


if(componentState[id].type === 'led'){

  const ledBody =
    el.querySelector('.led-body');

  if(ledBody){

    ledBody.style.background =
      `linear-gradient(
  rgba(255,170,170,0.35),
  rgba(255,255,255,0.45)
)`;

    ledBody.style.boxShadow =
      `none`;

    ledBody.style.opacity =
      `1`;

  }

}

if(componentState[id].type === 'rgb-led'){

  const cap =
    el.querySelector('.rgb-led-cap');

  if(cap){

    cap.style.background =
      `rgba(240,240,240,.55)`;


    cap.style.boxShadow =

      `
        inset -2px -2px 4px rgba(255,255,255,.7),
        inset 2px 2px 6px rgba(0,0,0,.35),
        0 4px 8px rgba(0,0,0,.3)
      `;

  }

}

  if(componentState[id].type === 'ldr'){

    const body =
      el.querySelector('.ldr-body');

    if(body){

      body.style.boxShadow =
        `inset 0 0 4px rgba(0,0,0,0.25)`;

    }

  }

});

  }

};