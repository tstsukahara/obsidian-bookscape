import {
  forceCollide,
  forceLink,
  ForceLink,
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

function distance(spacing: number) {
  return ({ edge }: Spring) => (edge ? 182 : 138) * spacing;
}

export function setSpacing(simulation: ReturnType<typeof arrange>, spacing: number) {
  simulation.force<ForceLink<MapNode, Spring>>("links")?.distance(distance(spacing));
  simulation.force("gap", forceCollide(62 * Math.min(1, spacing)).iterations(2));
}

export function arrange(cards: MapNode[], lines: Spring[], spacing = 1) {
  const demand = new Map<MapNode, number>();
  for (const { source, target } of lines) {
    for (const card of [source, target]) demand.set(card, (demand.get(card) ?? 0) + 1);
  }
  const links = forceLink<MapNode, Spring>(lines).strength(({ source, target, edge }) => {
    const weight = !edge ? 1.5 : edge.route?.length === 2 ? 0.9 : 0.4;
    return weight / Math.sqrt(Math.max(demand.get(source)!, demand.get(target)!));
  });
  const simulation = forceSimulation(cards)
    .stop()
    .force("links", links)
    .force("repulsion", forceManyBody().strength(-320).distanceMax(540))
    .force("x", forceX().strength(0.025))
    .force("y", forceY().strength(0.025));
  setSpacing(simulation, spacing);
  simulation.tick(72);
  return simulation;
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

export const displayDefaults = {
  size: 1,
  width: 1,
  spacing: 1,
  covers: 1.25,
  labels: 1.1,
};

export function appearance(zoom: number, display: typeof displayDefaults) {
  return {
    covers: zoom >= display.covers,
    labels: zoom >= display.labels,
    diameter: Math.max(4, Math.min(26, 14 * Math.sqrt(zoom))) * display.size,
  };
}

export function releaseBook(card: Card, pinned: boolean) {
  if (pinned) {
    card.fx = card.x;
    card.fy = card.y;
  } else {
    card.fx = card.fy = null;
  }
}
