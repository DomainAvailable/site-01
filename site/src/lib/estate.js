// Builds the estate map used on every service page: clusters of systems as hexagons,
// joined to a network core. Each node carries attributes that the graphic's states act on.
import { rng } from '../scripts/rng.js';

export const VIEW = { w: 1000, h: 600 };

const CLUSTERS = [
  { id: 'identity', label: 'Identity', cx: 200, cy: 150, cols: 3, rows: 2 },
  { id: 'cloud', label: 'Cloud', cx: 492, cy: 112, cols: 3, rows: 2 },
  { id: 'apps', label: 'Applications', cx: 795, cy: 140, cols: 4, rows: 2 },
  { id: 'network', label: 'Network', cx: 480, cy: 312, cols: 3, rows: 2 },
  { id: 'servers', label: 'Servers', cx: 790, cy: 420, cols: 5, rows: 3 },
  { id: 'storage', label: 'Storage and backup', cx: 210, cy: 440, cols: 3, rows: 2 },
  { id: 'legacy', label: 'Legacy', cx: 480, cy: 520, cols: 3, rows: 1 },
];

const R = 17;          // hexagon radius
const DX = R * 2.25;   // column spacing
const DY = R * 1.95;   // row spacing

export function hexPoints(x, y, r = R) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

export function buildEstate() {
  const r = rng(23);
  const nodes = [];
  const links = [];
  const hubs = {};

  for (const c of CLUSTERS) {
    const width = (c.cols - 1) * DX + (c.rows > 1 ? DX / 2 : 0);
    const height = (c.rows - 1) * DY;
    const ids = [];
    for (let row = 0; row < c.rows; row++) {
      for (let col = 0; col < c.cols; col++) {
        const x = c.cx - width / 2 + col * DX + (row % 2 ? DX / 2 : 0);
        const y = c.cy - height / 2 + row * DY;
        const id = `${c.id}-${row}-${col}`;
        ids.push(id);
        nodes.push({ id, cluster: c.id, x, y, attrs: {} });
      }
    }
    hubs[c.id] = ids[Math.floor(ids.length / 2)];
    c.box = { x: c.cx - width / 2 - R * 1.6, y: c.cy - height / 2 - R * 1.6, w: width + R * 3.2, h: height + R * 3.2 };
  }

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  // Links: every cluster hub to the network core, and a few cross links.
  for (const c of CLUSTERS) {
    if (c.id !== 'network') links.push([hubs[c.id], hubs.network]);
  }
  links.push([hubs.apps, hubs.servers], [hubs.servers, hubs.storage], [hubs.cloud, hubs.apps], [hubs.legacy, hubs.servers]);
  for (const n of nodes) {
    if (n.id !== hubs[n.cluster] && r() < 0.35) links.push([n.id, hubs[n.cluster]]);
  }

  // Attributes.
  for (const n of nodes) {
    const a = n.attrs;
    const roll = r();
    if (n.cluster === 'legacy') {
      a.legacy = '1';
      a.v = '2';
    } else if (roll < 0.22) a.v = '1';
    else if (roll < 0.38) a.v = '2';
    if (n.cluster === 'identity' && r() < 0.6) a.vi = '1';
    if ((n.cluster === 'apps' || n.cluster === 'network' || n.cluster === 'cloud') && r() < 0.55) a.cert = '1';
    if (n.cluster === 'identity' && r() < 0.5) a.cert = '1';
    if (r() < 0.32) a.hidden = '1';
    if (n.cluster === 'identity' || (n.cluster === 'servers' && r() < 0.6) || (n.cluster === 'storage' && r() < 0.4)) a.x = '1';
  }
  // Discovery always reaches the network core.
  for (const n of nodes) if (n.cluster === 'network') delete n.attrs.hidden;

  // Service accounts: small satellites around the identity cluster.
  const idc = CLUSTERS.find((c) => c.id === 'identity');
  const accounts = Array.from({ length: 7 }, (_, i) => {
    const ang = -Math.PI * 0.95 + (i / 6) * Math.PI * 1.3;
    return { x: idc.cx + Math.cos(ang) * 112, y: idc.cy + Math.sin(ang) * 82, stale: i % 3 === 0 };
  });

  // The attacker's way in: from outside to a server, through the network edge.
  const attackPath = `M 1000 250 C 930 250, 900 330, ${byId[hubs.servers].x} ${byId[hubs.servers].y}`;

  // Legacy systems still trusted by identity: the link Counterswarm cuts when it walls legacy off.
  const li = byId[hubs.legacy];
  const id = byId[hubs.identity];
  const legacyLink = `M ${li.x} ${li.y} C ${li.x - 220} ${li.y - 10}, ${id.x + 40} ${id.y + 170}, ${id.x} ${id.y}`;

  const linkLines = links.map(([a, b]) => ({ x1: byId[a].x, y1: byId[a].y, x2: byId[b].x, y2: byId[b].y, x: byId[a].attrs.x && byId[b].attrs.x }));

  return { nodes, links: linkLines, clusters: CLUSTERS, accounts, attackPath, legacyLink, hubs };
}
