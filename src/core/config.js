// Costanti condivise. Unità: metri, secondi, newton.
import * as THREE from 'three';

export const DECK_Y = 0.78;            // altezza del pontile sull'acqua
export const EYE = 1.64;               // altezza occhi in modalità senza visore
export const SUN_AZ = THREE.MathUtils.degToRad(-31); // a sinistra di chi guarda il lago
export const SUN_EL = THREE.MathUtils.degToRad(9.5);
export const SUN = new THREE.Vector3(
  Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), -Math.cos(SUN_AZ) * Math.cos(SUN_EL));

export const ROD = {
  length: 2.15,          // dalla mano alla punta
  butt: 0.3,             // manico dietro la mano
  reelZ: -0.1,           // posizione del mulinello lungo la canna
  reelY: -0.105,
  crankX: -0.075,        // la manovella sta a sinistra
  crankR: 0.058,         // raggio della manovella
  tilt: THREE.MathUtils.degToRad(22), // quanto la canna punta più in alto del controller
};

export const LINE = {
  breakN: 40,            // carico di rottura
  drag: 0.68,            // la frizione cede a questa frazione del carico
  stiffness: 15,         // N per metro (canna e filo insieme)
  perTurn: 0.85,         // metri recuperati per giro di manovella
  hang: 0.8,             // filo fuori dalla punta a riposo
};

export const uTime = { value: 0 };
