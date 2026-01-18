import { Packet } from './worker/reorderer';

// Import worker URL using Vite specific syntax
import Worker from './worker/worker?worker';
// Import worklet URL
import playerWorkletUrl from './player/player.worklet.ts?worker&url';
// Import WASM URL
import playerWasmUrl from './player/pkg/player_bg.wasm?url';
import analyzerWasmUrl from './worker/pkg/analyzer_bg.wasm?url';

export class AudioPipeline {
  private worker: Worker;
  private workletNode: AudioWorkletNode | null = null;
  private ready: Promise<void>;
  private context: AudioContext;
  private sampleRate: number;

  constructor(sampleRate: number) {
    this.context = new AudioContext({ latencyHint: 'interactive', sampleRate });

    this.sampleRate = sampleRate;

    this.worker = new Worker();
    this.worker.onmessage = this.handleAnalyzerMessage.bind(this);

    this.ready = this.init();
  }

  private async init() {
    // Load Analyzer WASM
    const analyzerWasmResponse = await fetch(analyzerWasmUrl);
    const analyzerWasmBytes = await analyzerWasmResponse.arrayBuffer();

    // Init Analyzer
    this.worker.postMessage(
      {
        type: 'init',
        sampleRate: this.sampleRate,
        analyzerWasmBytes,
      },
      [analyzerWasmBytes],
    );

    // Load Player WASM
    const wasmResponse = await fetch(playerWasmUrl);
    const wasmBytes = await wasmResponse.arrayBuffer();

    // Load Worklet
    try {
      await this.context.audioWorklet.addModule(playerWorkletUrl);
      this.workletNode = new AudioWorkletNode(this.context, 'jitter-buffer-processor', {
        outputChannelCount: [1], // Mono
        processorOptions: {
          wasmBytes,
          sampleRate: this.sampleRate,
        },
      });
      this.workletNode.connect(this.context.destination);

      // Handle Worklet Ready
      this.workletNode.port.onmessage = (e) => {
        if (e.data.type === 'ready') console.log('Worklet Ready');
      };
    } catch (e) {
      console.error('Failed to load worklet', e);
    }
  }

  async pushPacket(packet: Packet) {
    await this.ready;

    // Forward directly to worker
    this.worker.postMessage({
      type: 'packet',
      packet,
    });
  }

  private handleAnalyzerMessage(e: MessageEvent) {
    const data = e.data;
    if (data.type === 'result') {
      const { buffer, operation, segmentStart, segmentLength } = data;
      // 4. Send to Player
      if (this.workletNode && buffer) {
        this.workletNode.port.postMessage(
          {
            type: 'push',
            samples: buffer,
            operation,
            segmentStart,
            segmentLength,
          },
          [buffer.buffer],
        ); // Transfer to worklet
      }
    }
  }

  async resume() {
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
  }
}
