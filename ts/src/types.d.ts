// Basic type definitions for AudioWorkletGlobalScope if not available

declare var sampleRate: number;

interface AudioWorkletProcessor {

    readonly port: MessagePort;
    process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean;
}

declare var AudioWorkletProcessor: {
    prototype: AudioWorkletProcessor;
    new(options?: any): AudioWorkletProcessor;
};

declare function registerProcessor(name: string, processorCtor: (new (options?: any) => AudioWorkletProcessor)): void;

declare module 'opus-decoder' {
    export class OpusDecoder {
        ready: Promise<void>;
        constructor(options?: { sampleRate?: number; channels?: number });
        decodeFrame(data: Uint8Array): { channelData: Float32Array[]; samplesDecoded: number };
        free(): void;
    }
}

declare module '*?worker' {
    const workerConstructor: {
        new (): Worker;
    };
    export default workerConstructor;
}

declare module '*?url' {
    const url: string;
    export default url;
}


declare module '*?worker&url' {
    const url: string;
    export default url;
}
