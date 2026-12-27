declare module "d3-force-3d" {
  export interface SimNode {
    x?: number;
    y?: number;
    z?: number;
    [key: string]: unknown;
  }
  // The library ships without types. Only the parts used in lib/layout.ts are declared.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  export function forceSimulation(nodes: any[], dimensions?: 1 | 2 | 3): any;
  export function forceLink(links: any[]): any;
  export function forceManyBody(): any;
  export function forceCollide(radius: any): any;
  export function forceX(x: any): any;
  export function forceY(y: any): any;
  export function forceZ(z: any): any;
}
