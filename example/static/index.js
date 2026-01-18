import { AudioPipeline } from './lib/web-audio-jitter-buffer.js';
import { Streaming } from './streaming.js';

const urlInput = document.getElementById('url');
const startButton = document.getElementById('start');

const jitterInput = document.getElementById('jitter');
const packetLossInput = document.getElementById('packet-loss');
const configureButton = document.getElementById('configure');

const pauseDurationInput = document.getElementById('pause-duration');
const pausePacketsButton = document.getElementById('pause-packets');

const targetDelayEl = document.getElementById('target-delay');
const bufferedAudioEl = document.getElementById('buffered-audio');

// AudioPipeline creates its own AudioContext
const pipeline = new AudioPipeline(48000);
const streaming = new Streaming();

async function start() {
  /* Stats not yet implemented in Pipeline
  let lastStatUpdate = Date.now();
  // TODO: Expose stats from pipeline
  */

  streaming.onPacket((packet) => {
    // Map streaming packet to pipeline packet
    pipeline.pushPacket({
      payload: packet.payload,
      sequence: packet.seq,
      timestamp: packet.timestamp,
    });
  });

  streaming.connect();
}

let running = false;
startButton.addEventListener('click', async () => {
  if (!running) {
    const url = urlInput.value.trim();
    if (!url) {
      return alert('Please enter an audio URL.');
    }

    running = true;
    startButton.innerText = 'Stop';
    await pipeline.resume();
    streaming.startStream(url);
  } else {
    running = false;
    startButton.innerText = 'Start Streaming';
    running = false;
    startButton.innerText = 'Start Streaming';
    // pipeline.suspend()? No method yet.
    streaming.stopStream();
  }
});

configureButton.addEventListener('click', async () => {
  const jitterMs = new Number(jitterInput.value.trim());
  if (Number.isNaN(jitterMs) || jitterMs < 0) {
    jitterMs = 0;
  }

  const packetLoss = new Number(packetLossInput.value.trim());
  if (Number.isNaN(packetLoss) || packetLoss < 0) {
    packetLoss = 0;
  } else if (packetLoss > 1) {
    packetLoss = 1;
  }

  streaming.configure({ jitterMs, packetLoss });
});

pausePacketsButton.addEventListener('click', async () => {
  const pauseDuration = new Number(pauseDurationInput.value.trim());
  if (Number.isNaN(pauseDuration) || pauseDuration < 0) {
    pauseDuration = 0;
  }

  streaming.pausePackets({ pauseMs: pauseDuration });
});

start();
