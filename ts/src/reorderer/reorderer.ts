// Packet interface based on user description: payload, rtptimestamp (samples), sequence number
export interface Packet {
    payload: Uint8Array;
    timestamp: number;
    sequence: number;
}

export interface ReordererStats {
    totalPackets: number;
    droppedPackets: number;
    outOfOrderPackets: number;
    duplicatePackets: number;
}

export class Reorderer {
    private expectedSequence: number | null = null;
    private buffer: Map<number, Packet> = new Map();
    private stats: ReordererStats = {
        totalPackets: 0,
        droppedPackets: 0,
        outOfOrderPackets: 0,
        duplicatePackets: 0
    };
    private readonly MAX_BUFFER_SIZE = 50; // Safety limit

    constructor() {
        console.log("Reorderer initialized");
    }

    /**
     * Push a packet into the reorderer.
     * Returns an array of packets that are now ready to be processed in order.
     */
    push(packet: Packet): Packet[] {
        this.stats.totalPackets++;

        if (this.expectedSequence === null) {
            this.expectedSequence = packet.sequence + 1;
            return [packet];
        }

        const diff = packet.sequence - this.expectedSequence;

        if (diff === 0) {
            // Expected packet
            this.expectedSequence++;
            const result = [packet];
            
            // Check if we have subsequent packets buffered
            while (this.buffer.has(this.expectedSequence)) {
                const next = this.buffer.get(this.expectedSequence)!;
                this.buffer.delete(this.expectedSequence);
                result.push(next);
                this.expectedSequence++;
            }
            return result;
        } else if (diff > 0) {
             // Future packet (gap detected)
             this.stats.outOfOrderPackets++;
             if (this.buffer.has(packet.sequence)) {
                 this.stats.duplicatePackets++;
             } else {
                 this.buffer.set(packet.sequence, packet);
                 
                 // If buffer gets too big, we might need to skip ahead
                 if (this.buffer.size > this.MAX_BUFFER_SIZE) {
                     // Simple strategy: drop gaps and move to the smallest sequence we have
                     // Ideally we should have a timestamp based expiration or similar
                     // For now, force catch up to the smallest buffered packet
                     this.flushBufferGap();
                 }
             }
             return [];
        } else {
            // Late packet (already processed this sequence)
            this.stats.droppedPackets++;
            return []; // Drop it
            // Note: In some cases we might want to output it if we have a robust downstream, 
            // but the prompt says "re-orderer... by default drop out of order packets"
        }
    }

    private flushBufferGap() {
        // Find the smallest sequence in buffer
        let minSeq = Infinity;
        for (const seq of this.buffer.keys()) {
            if (seq < minSeq) minSeq = seq;
        }
        
        if (minSeq === Infinity) return;

        // Jump expected sequence to minSeq
        // The packets between current expectedSequence and minSeq are officially dropped/missing
        // We could log this or update stats if we tracked "missing" vs "late-dropped"
        this.expectedSequence = minSeq;
    }

    getStats(): ReordererStats {
        return { ...this.stats };
    }
}
