const svg = document.querySelector('#knowledge-graph');
const source = document.querySelector('#graph-data');

if (svg && source) {
  const graph = JSON.parse(source.textContent);
  const namespace = 'http://www.w3.org/2000/svg';
  let animationFrame;

  function draw() {
    svg.replaceChildren();
    const width = svg.clientWidth || 320;
    const height = svg.clientHeight || 330;
    const nodes = graph.nodes.map((node, index) => ({
      ...node,
      x: width / 2 + Math.cos(index * 2.4) * Math.min(width, height) * .3,
      y: height / 2 + Math.sin(index * 2.4) * Math.min(width, height) * .3,
      vx: 0,
      vy: 0
    }));
    const nodeMap = new Map(nodes.map((node) => [node.id, node]));
    const links = graph.links.map((link) => ({ ...link, source: nodeMap.get(link.source), target: nodeMap.get(link.target) })).filter((link) => link.source && link.target);
    const lineElements = links.map((link) => {
      const line = document.createElementNS(namespace, 'line');
      line.setAttribute('stroke-width', String(Math.min(1 + link.weight * .3, 4)));
      line.setAttribute('opacity', String(Math.min(.35 + link.weight * .08, .9)));
      const title = document.createElementNS(namespace, 'title');
      title.textContent = link.reasons.join('；');
      line.append(title);
      svg.append(line);
      return line;
    });
    const nodeElements = nodes.map((node) => {
      const group = document.createElementNS(namespace, 'g');
      const circle = document.createElementNS(namespace, 'circle');
      const label = document.createElementNS(namespace, 'text');
      circle.setAttribute('r', String(node.type === 'category' ? 11 : node.type === 'tag' ? 6 : Math.min(7 + node.tags.length, 12)));
      circle.dataset.type = node.type;
      const title = document.createElementNS(namespace, 'title');
      title.textContent = `${node.title} · ${node.category}`;
      label.textContent = node.title.length > 12 ? `${node.title.slice(0, 12)}…` : node.title;
      label.setAttribute('x', '12');
      label.setAttribute('y', '4');
      circle.append(title);
      group.append(circle, label);
      group.addEventListener('click', () => {
        if (node.type === 'category') window.location.href = `/?category=${encodeURIComponent(node.category)}`;
        else if (node.type === 'tag') window.location.href = `/?tag=${encodeURIComponent(node.tag)}`;
        else window.location.href = `/posts/${encodeURIComponent(node.id)}`;
      });
      let dragging = false;
      group.addEventListener('pointerdown', (event) => { dragging = true; group.setPointerCapture(event.pointerId); event.preventDefault(); });
      group.addEventListener('pointermove', (event) => {
        if (!dragging) return;
        const rect = svg.getBoundingClientRect();
        node.x = event.clientX - rect.left;
        node.y = event.clientY - rect.top;
        node.vx = 0;
        node.vy = 0;
      });
      group.addEventListener('pointerup', () => { dragging = false; });
      svg.append(group);
      return group;
    });

    let ticks = 0;
    function simulate() {
      for (const node of nodes) {
        node.vx += (width / 2 - node.x) * .0007;
        node.vy += (height / 2 - node.y) * .0007;
      }
      for (let left = 0; left < nodes.length; left += 1) {
        for (let right = left + 1; right < nodes.length; right += 1) {
          const dx = nodes[right].x - nodes[left].x || .1;
          const dy = nodes[right].y - nodes[left].y || .1;
          const distanceSquared = dx * dx + dy * dy;
          const force = Math.min(120 / distanceSquared, .7);
          nodes[left].vx -= dx * force;
          nodes[left].vy -= dy * force;
          nodes[right].vx += dx * force;
          nodes[right].vy += dy * force;
        }
      }
      for (const link of links) {
        const dx = link.target.x - link.source.x;
        const dy = link.target.y - link.source.y;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (distance - 90) * .0018;
        link.source.vx += dx * force;
        link.source.vy += dy * force;
        link.target.vx -= dx * force;
        link.target.vy -= dy * force;
      }
      nodes.forEach((node, index) => {
        node.vx *= .88;
        node.vy *= .88;
        node.x = Math.max(15, Math.min(width - 15, node.x + node.vx));
        node.y = Math.max(15, Math.min(height - 15, node.y + node.vy));
        nodeElements[index].setAttribute('transform', `translate(${node.x} ${node.y})`);
      });
      links.forEach((link, index) => {
        lineElements[index].setAttribute('x1', link.source.x);
        lineElements[index].setAttribute('y1', link.source.y);
        lineElements[index].setAttribute('x2', link.target.x);
        lineElements[index].setAttribute('y2', link.target.y);
      });
      ticks += 1;
      if (ticks < 500) animationFrame = requestAnimationFrame(simulate);
    }
    cancelAnimationFrame(animationFrame);
    simulate();
  }

  draw();
  document.querySelector('#reset-graph')?.addEventListener('click', draw);
  window.addEventListener('resize', () => {
    clearTimeout(window.graphResizeTimer);
    window.graphResizeTimer = setTimeout(draw, 150);
  });
}
