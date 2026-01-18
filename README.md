# Web Audio Jitter Buffer

## Project Description

A modular, high-performance web audio processing pipeline designed for low-latency interactive audio applications.

## Development

1. `cd example`
2. `docker compose up --watch --build`
3. open http://localhost:8080

## Motivation

WebRTC's jitter buffer is good in quality, but not modular enough to be used outside of the WebRTC stack.

https://github.com/security-union/videocall-rs/tree/main/neteq contains a good re-implementation of the jitter buffer, but it still introduces audio artifacts between the jitter buffer and the playback, due to JS limitations in communicating with the audio thread.

Moving the whole jitter buffer into the audio thread is not viable, because the analysis part of the jitter buffer is too heavy for the audio thread.

This project aims to solve these issues by decoupling the heavy analysis logic from the real-time audio processing loop, ensuring minimal blocking on the audio thread while maintaining high-quality packet recovery and time-stretching capabilities.

## Architecture

The system is composed of several modular components connected via a pipeline:

1.  **Re-orderer**: Handles out-of-order packets (mainly required in heavily firewalled environments).
2.  **Decoder**: Opus decoder (via libopus).
3.  **Analyzer**: A Rust WASM component running in a separate Worker thread. Performs CPU-intensive analysis to identify segments suitable for acceleration or expansion.
4.  **Player**: An Audio Worklet that manages the actual audio buffering, jitter statistics, and applies time-stretch operations based on analysis.

### High-Level Data Flow

```ascii
                                    +-----------------+
                                    | Incoming Packets|
                                    +--------+--------+
                                             |
                                             v
                                    +--------+--------+
                                    |   Re-orderer    |
                                    |      (JS)       |
                                    +--------+--------+
                                             |
                                             v
                                    +--------+--------+
                                    |     Decoder     |
                                    | (Opus/libopus)  |
                                    +--------+--------+
                                             |
                                             v
       +-------------------------------------+-------------------------------------+
       |                                                                           |
       v                                                                           v
+------+----------+                                                       +--------+-------+
|    Analyzer     |                                                       |     Player     |
| (Worker Thread) |                                                       | (Audio Worklet)|
|   [Rust WASM]   |  ------------------ Analysis Results ---------------->| [Jitter Buffer]|
|                 |                                                       | [Time Stretch] |
+-----------------+                                                       +--------+-------+
                                                                                   |
                                                                                   v
                                                                            +------+------+
                                                                            | Audio Dest. |
                                                                            +-------------+
```
