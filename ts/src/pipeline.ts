import { Reorderer, Packet } from './reorderer/reorderer';
import { Decoder } from './decoder/decoder';
// Import worker URL using Vite specific syntax
import AnalyzerWorker from './analyzer/analyzer.worker?worker';
// Import worklet URL
import playerWorkletUrl from './player/player.worklet.ts?worker&url';
// Import WASM URL
import playerWasmUrl from './player/pkg/player_bg.wasm?url';
import analyzerWasmUrl from './analyzer/pkg/analyzer_bg.wasm?url';

export class AudioPipeline {
    private reorderer: Reorderer;
    private decoder: Decoder;
    private analyzerWorker: Worker;
    private context: AudioContext;
    private workletNode: AudioWorkletNode | null = null;
    private ready: Promise<void>;

    constructor() {
        this.reorderer = new Reorderer();
        this.decoder = new Decoder();
        this.context = new AudioContext({ latencyHint: 'interactive' });
        
        this.analyzerWorker = new AnalyzerWorker();
        this.analyzerWorker.onmessage = this.handleAnalyzerMessage.bind(this);

        this.ready = this.init();
    }

    private async init() {
        await this.decoder.waitReady();
        
        // Load Analyzer WASM
        const analyzerWasmResponse = await fetch(analyzerWasmUrl);
        const analyzerWasmBytes = await analyzerWasmResponse.arrayBuffer();

        // Init Analyzer
        this.analyzerWorker.postMessage({ 
            type: 'init', 
            sampleRate: this.context.sampleRate,
            wasmBytes: analyzerWasmBytes
        }, [analyzerWasmBytes]);

        // Load Player WASM
        const wasmResponse = await fetch(playerWasmUrl);
        const wasmBytes = await wasmResponse.arrayBuffer();

        // Load Worklet
        try {
            await this.context.audioWorklet.addModule(playerWorkletUrl);
            this.workletNode = new AudioWorkletNode(this.context, 'jitter-buffer-processor', {
                outputChannelCount: [1], // Mono
                processorOptions: {
                    wasmBytes
                }
            });
            this.workletNode.connect(this.context.destination);
            
            // Handle Worklet Ready
            this.workletNode.port.onmessage = (e) => {
                if (e.data.type === 'ready') console.log("Worklet Ready");
            };
        } catch (e) {
            console.error("Failed to load worklet", e);
        }
    }

    async pushPacket(packet: Packet) {
        await this.ready;
        
        // 1. Reorder
        const ordered = this.reorderer.push(packet);
        
        for (const p of ordered) {
            // 2. Decode
            const pcm = this.decoder.decode(p.payload);
            if (pcm.length > 0) {
                // 3. Analyze (async)
                // Transfer PCM to worker
                this.analyzerWorker.postMessage({
                    type: 'analyze',
                    buffer: pcm,
                    timestamp: p.timestamp
                }, [pcm.buffer]);
            }
        }
    }

    private handleAnalyzerMessage(e: MessageEvent) {
        const data = e.data;
        if (data.type === 'result') {
            const { buffer, operation, segmentStart, segmentLength } = data;
            // 4. Send to Player
            if (this.workletNode && buffer) {
                this.workletNode.port.postMessage({
                    type: 'push',
                    samples: buffer,
                    operation,
                    segmentStart,
                    segmentLength
                }, [buffer.buffer]); // Transfer to worklet
            }
        }
    }
    
    async resume() {
        if (this.context.state === 'suspended') {
            await this.context.resume();
        }
    }
}
