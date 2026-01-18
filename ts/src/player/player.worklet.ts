import './polyfill';
import { initSync, JitterBuffer } from './pkg/player';

class JitterBufferProcessor extends AudioWorkletProcessor {
    private buffer: JitterBuffer | null = null;
    private initialized = false;

    constructor(options: AudioWorkletNodeOptions) {
        super();
        this.port.onmessage = this.handleMessage.bind(this);
        
        if (options.processorOptions && options.processorOptions.wasmBytes) {
            this.initWasm(options.processorOptions.wasmBytes);
        } else {
            this.port.postMessage({ type: 'error', error: 'No WASM bytes provided' });
        }
    }

    initWasm(bytes: ArrayBuffer) {
        try {
            initSync(bytes);
            // Default config: 60ms min latency, 200ms max
            // sampleRate is a global in AudioWorkletGlobalScope
            this.buffer = new JitterBuffer(sampleRate, 60, 200);
            this.initialized = true;
            this.port.postMessage({ type: 'ready' });
        } catch (e) {
            console.error("WASM init error", e);
            this.port.postMessage({ type: 'error', error: String(e) });
        }
    }

    handleMessage(event: MessageEvent) {
        if (!this.initialized || !this.buffer) return;
        
        const data = event.data;
        if (data.type === 'push') {
            const samples = data.samples; // Float32Array
            if (samples) {
                this.buffer.push_samples(samples);
            }
        } else if (data.type === 'params') {
             // TODO: update latency params
        }
    }

    process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean {
        // Output audio
        if (!this.initialized || !this.buffer) {
            return true; // Keep alive until ready
        }

        const output = outputs[0];
        if (!output || output.length === 0) return true;
        
        const channelData = output[0];
        const requestSize = channelData.length; // Usually 128
        
        // Pop samples from Rust buffer (returns Float32Array copy)
        const samples = this.buffer.pop_samples(requestSize);
        
        if (samples.length > 0) {
            channelData.set(samples);
            // If stereo, we might want to duplicate or use 2 channels in Rust
            // For now, duplicate to other channels if present
            for (let i = 1; i < output.length; i++) {
                output[i].set(samples);
            }
        }

        // Periodically drop stats? (Optional)
        
        return true;
    }
}

registerProcessor('jitter-buffer-processor', JitterBufferProcessor);

