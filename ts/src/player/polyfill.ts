/* eslint-disable @typescript-eslint/no-explicit-any */
// Minimal polyfills for AudioWorklet environment

if (typeof globalThis.TextDecoder === 'undefined') {
    (globalThis as any).TextDecoder = class TextDecoder {
        decode(octets?: Uint8Array): string {
            if (!octets) {
                return '';
            }
            let string = '';
            let i = 0;
            while (i < octets.length) {
                let octet = octets[i];
                let bytesNeeded = 0;
                let codePoint = 0;
                if (octet <= 0x7f) {
                    bytesNeeded = 0;
                    codePoint = octet & 0xff;
                } else if (octet <= 0xdf) {
                    bytesNeeded = 1;
                    codePoint = octet & 0x1f;
                } else if (octet <= 0xef) {
                    bytesNeeded = 2;
                    codePoint = octet & 0x0f;
                } else if (octet <= 0xf4) {
                    bytesNeeded = 3;
                    codePoint = octet & 0x07;
                }
                if (octets.length - i - bytesNeeded > 0) {
                    let k = 0;
                    while (k < bytesNeeded) {
                        octet = octets[i + k + 1];
                        codePoint = (codePoint << 6) | (octet & 0x3f);
                        k += 1;
                    }
                } else {
                    codePoint = 0xfffd;
                    bytesNeeded = octets.length - i;
                }
                string += String.fromCodePoint(codePoint);
                i += bytesNeeded + 1;
            }
            return string;
        }
    };
}

if (typeof globalThis.TextEncoder === 'undefined') {
    (globalThis as any).TextEncoder = class TextEncoder {
        encode(input?: string): Uint8Array {
            if (typeof input === 'undefined') {
                return new Uint8Array(0);
            }
            const string = String(input);
            const octets: number[] = [];
            const length = string.length;
            let i = 0;
            while (i < length) {
                const codePoint = string.codePointAt(i)!;
                let c = 0;
                let bits = 0;
                if (codePoint <= 0x0000007f) {
                    c = 0;
                    bits = 0x00;
                } else if (codePoint <= 0x000007ff) {
                    c = 6;
                    bits = 0xc0;
                } else if (codePoint <= 0x0000ffff) {
                    c = 12;
                    bits = 0xe0;
                } else if (codePoint <= 0x001fffff) {
                    c = 18;
                    bits = 0xf0;
                }
                octets.push(bits | (codePoint >> c));
                c -= 6;
                while (c >= 0) {
                    octets.push(0x80 | ((codePoint >> c) & 0x3f));
                    c -= 6;
                }
                i += codePoint >= 0x10000 ? 2 : 1;
            }
            return new Uint8Array(octets);
        }
    };
}

// // required by opus decoder if it tries to spawn workers (it shouldn't in generic wasm, but good to have)
// if (typeof (globalThis as any).Worker === 'undefined') {
//     (globalThis as any).Worker = class Worker { };
// }

// // Minimal URL polyfill for wasm-bindgen's "new URL('file.wasm', import.meta.url)" usage
// if (typeof (globalThis as any).URL === 'undefined') {
//     (globalThis as any).URL = class URL {
//         href: string;
//         constructor(url: string, base?: string) {
//             if (base) {
//                 // Extremely simple relative path resolution
//                 if (base.endsWith('/')) {
//                     this.href = base + url;
//                 } else {
//                     // Remove last segment
//                     const lastSlash = base.lastIndexOf('/');
//                     if (lastSlash !== -1) {
//                         this.href = base.substring(0, lastSlash + 1) + url;
//                     } else {
//                         this.href = url;
//                     }
//                 }
//             } else {
//                 this.href = url;
//             }
//         }
//         toString() {
//             return this.href;
//         }
//     };
// }

// // Polyfill self and location for AudioWorklet if missing (Vite/WASM glue often assumes these)
// if (typeof globalThis.self === 'undefined') {
//     (globalThis as any).self = globalThis;
// }

// if (typeof (globalThis as any).self.location === 'undefined') {
//     (globalThis as any).self.location = {
//         href: '' // Default to empty string or some dummy value
//     };
// }
