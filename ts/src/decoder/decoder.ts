import { OpusDecoder } from 'opus-decoder';

export class Decoder {
    private decoder: OpusDecoder;
    private ready: Promise<void>;

    constructor(sampleRate: number = 48000, channels: number = 1) {
        this.decoder = new OpusDecoder({
            sampleRate,
            channels,
        });
        
        this.ready = this.decoder.ready;
    }

    async waitReady(): Promise<void> {
        return this.ready;
    }

    decode(payload: Uint8Array): Float32Array {
        // decodeFrame returns { channelData: Float32Array[], samplesDecoded: number }
        // We assume mono/stereo but we want a single Float32Array usually or array of them per channel?
        // Let's assume user wants planar data or interleaved? Web Audio usually deals with planar buffer.
        // For simplicity let's return the first channel or mix? 
        // actually opus-decoder logic: decodeFrame(data)
        
        try {
            const decoded = this.decoder.decodeFrame(payload);
            // decoded.channelData is Array<Float32Array>
            if (decoded.channelData.length > 0) {
                return decoded.channelData[0]; // Return first channel for now (mono assumption)
            }
        } catch (e) {
            console.error("Decode error", e);
        }
        return new Float32Array(0);
    }
    
    free() {
        this.decoder.free();
    }
}
