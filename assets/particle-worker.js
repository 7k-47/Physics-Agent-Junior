import {buildShapes} from './particle-shapes.js?v=01a1117129';

self.onmessage = ({data: {count, density}}) => {
  try {
    const shapes = buildShapes(count, density);
    const buffers = Object.values(shapes.attributes).map(array => array.buffer);
    self.postMessage(shapes, [...buffers, shapes.ginkgo.pixels.buffer, shapes.ginkgo.departures.buffer]);
  } catch (error) {
    self.postMessage({error: error.message});
  } finally {
    self.close();
  }
};
