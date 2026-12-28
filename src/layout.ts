import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  SimulationNodeDatum,
} from "d3-force";
import { Book, Point, Relation } from "./graph";

export interface MapNode extends SimulationNodeDatum, Point {
  x: number;
  y: number;
  el: HTMLButtonElement;
}

export interface Card extends MapNode {
  book: Book;
}

export interface Line {
  source: Card;
  target: Card;
  edge: Relation;
}

interface Spring {
  source: MapNode;
  target: MapNode;
  edge?: Relation;
}

export function arrange(cards: MapNode[], lines: Spring[]) {
  const demand = new Map<MapNode, number>();
  for (const { source, target } of lines) {
    for (const card of [source, target]) demand.set(card, (demand.get(card) ?? 0) + 1);
  }
  const links = forceLink<MapNode, Spring>(lines)
    .distance(({ edge }) => (edge ? 182 : 138))
    .strength(({ source, target, edge }) => {
      const weight = !edge ? 1.5 : edge.route?.length === 2 ? 0.9 : 0.4;
      return weight / Math.sqrt(Math.max(demand.get(source)!, demand.get(target)!));
    });
  const simulation = forceSimulation(cards)
    .stop()
    .force("links", links)
    .force("repulsion", forceManyBody().strength(-320).distanceMax(540))
    .force("x", forceX().strength(0.025))
    .force("y", forceY().strength(0.025))
    .force("gap", forceCollide(65).iterations(2));
  simulation.tick(72);
}

export function fit(cards: Point[], width: number, height: number) {
  const xs = cards.map((card) => card.x);
  const ys = cards.map((card) => card.y);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs);
  const minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const zoom = Math.min(1, width / (maxX - minX + 160), height / (maxY - minY + 168));
  return { zoom, x: width / 2 - ((minX + maxX) / 2) * zoom, y: height / 2 - ((minY + maxY) / 2) * zoom };
}

export function distanceToLine(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t = length2 ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2)) : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
