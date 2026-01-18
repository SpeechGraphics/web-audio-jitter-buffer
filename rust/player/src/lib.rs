use wasm_bindgen::prelude::*;
use log::info;
use std::collections::VecDeque;


#[wasm_bindgen]
pub fn init_logging() {
    common::init().ok();
}

#[wasm_bindgen]

pub struct JitterBuffer {
    // Determine the buffer size based on sample rate and latency requirements
    sample_rate: u32,
    buffer: VecDeque<f32>,
    min_latency_samples: usize,
    max_latency_samples: usize,
    underflow_count: u32,
    overflow_count: u32,
}

#[wasm_bindgen]
impl JitterBuffer {
    #[wasm_bindgen(constructor)]
    pub fn new(sample_rate: u32, min_latency_ms: u32, max_latency_ms: u32) -> JitterBuffer {
        let min_latency_samples = (sample_rate as f32 * min_latency_ms as f32 / 1000.0) as usize;
        let max_latency_samples = (sample_rate as f32 * max_latency_ms as f32 / 1000.0) as usize;
        
        info!("Initializing JitterBuffer: sample_rate={}, min_latency_ms={}, max_latency_ms={}", 
              sample_rate, min_latency_ms, max_latency_ms);

        JitterBuffer {
            sample_rate,
            buffer: VecDeque::with_capacity(max_latency_samples * 2),
            min_latency_samples,
            max_latency_samples,
            underflow_count: 0,
            overflow_count: 0,
        }
    }

    pub fn push_samples(&mut self, samples: &[f32]) {
        // Enforce max capacity simply for now
        if self.buffer.len() + samples.len() > self.max_latency_samples * 2 {
            self.overflow_count += 1;
            // Drop oldest? Or reject new?
            // Usually drop oldest to catch up
            let overflow = (self.buffer.len() + samples.len()) - (self.max_latency_samples * 2);
            if overflow < self.buffer.len() {
                 self.buffer.drain(0..overflow);
            } else {
                 self.buffer.clear();
            }
        }
        
        for &s in samples {
            self.buffer.push_back(s);
        }
    }

    pub fn pop_samples(&mut self, count: usize) -> Vec<f32> {
        let mut output = Vec::with_capacity(count);
        
        if self.buffer.len() < count {
            self.underflow_count += 1;
            // Not enough data.
            // Ideally we would stretch or conceal.
            // For now, fill with what we have and then zeros?
            // Or better: Just output zeros if completely empty, or drain what we have.
            // Let's implement simple silence injection for underflow for now.
             for _ in 0..count {
                 output.push(self.buffer.pop_front().unwrap_or(0.0));
             }
        } else {
            for _ in 0..count {
                output.push(self.buffer.pop_front().unwrap()); 
            }
        }
        output
    }

    pub fn get_buffer_depth(&self) -> usize {
        self.buffer.len()
    }
    
    pub fn get_stats(&self) -> Vec<u32> {
        vec![self.underflow_count, self.overflow_count, self.buffer.len() as u32]
    }
}

