import {buildShapes} from './particle-shapes.js';

self.onmessage = async ({data: count}) => {
  try {
    const shapes = await buildShapes(count);
    const buffers = Object.values(shapes.attributes).map(array => array.buffer);
    self.postMessage(shapes, [...buffers, shapes.ginkgo.pixels.buffer, shapes.ginkgo.departures.buffer]);
  } catch (error) {
    self.postMessage({error: error.message});
  } finally {
    self.close();
  }
};
