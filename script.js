d3.json("data.json").then(flatData => {
    
    // 1. TRANSFORMASI DATA (Satu sumber untuk kedua grafik)
    const nestedData = d3.group(flatData, 
        d => d.Tahun, 
        d => d.Quartal, 
        d => d.Category
    );

    const rootData = {
        name: "Superstore",
        children: Array.from(nestedData, ([year, quarters]) => ({
            name: "Tahun " + year,
            children: Array.from(quarters, ([quarter, categories]) => ({
                name: quarter,
                children: Array.from(categories, ([category, items]) => ({
                    name: category
                }))
            }))
        }))
    };

    // Panggil fungsi pembuat grafik
    drawRadialTree(rootData, "#tree-viz");
    drawSunburst(rootData, "#sunburst-viz");

}).catch(err => console.error("Gagal memuat data:", err));

/**
 * FUNGSI 1: RADIAL TIDY TREE
 */
function drawRadialTree(data, containerId) {
    const width = 600;
    const radius = width / 2 - 80;

    const svg = d3.select(containerId)
        .append("svg")
        .attr("viewBox", [-width / 2, -width / 2, width, width])
        .call(d3.zoom().on("zoom", (event) => {
            g.attr("transform", event.transform);
        }));

    const g = svg.append("g");

    const tree = d3.tree()
        .size([2 * Math.PI, radius])
        .separation((a, b) => (a.parent == b.parent ? 1 : 2) / a.depth);

    const root = tree(d3.hierarchy(data)
        .sort((a, b) => d3.ascending(a.data.name, b.data.name)));

    // Gambar Garis (Links)
    const links = g.append("g")
        .attr("fill", "none")
        .attr("stroke", "rgba(255, 255, 255, 0.2)")
        .attr("stroke-width", 1.5)
      .selectAll("path")
      .data(root.links())
      .join("path")
        .attr("d", d3.linkRadial().angle(d => d.x).radius(d => d.y));

    // Animasi Garis Tumbuh
    links.each(function() {
        const length = this.getTotalLength();
        d3.select(this)
            .attr("stroke-dasharray", length + " " + length)
            .attr("stroke-dashoffset", length)
            .transition().duration(2000).attr("stroke-dashoffset", 0);
    });

    // Gambar Titik (Nodes)
    const node = g.append("g")
      .selectAll("g")
      .data(root.descendants())
      .join("g")
        .attr("transform", d => `rotate(${d.x * 180 / Math.PI - 90}) translate(${d.y},0)`);

    node.append("circle")
        .attr("fill", d => {
            if (d.depth === 0) return "#00d2ff";
            if (d.depth === 1) return "#3a86ff";
            if (d.depth === 2) return "#8338ec";
            return "#ff006e";
        })
        .attr("r", 4)
        .style("filter", "drop-shadow(0 0 5px currentColor)");

    node.append("text")
        .attr("transform", d => d.x >= Math.PI ? "rotate(180)" : null)
        .attr("dy", "0.31em")
        .attr("x", d => d.x < Math.PI === !d.children ? 8 : -8)
        .attr("text-anchor", d => d.x < Math.PI === !d.children ? "start" : "end")
        .style("fill", "#fff")
        .style("font-size", "10px")
        .text(d => d.data.name);
}

/**
 * FUNGSI 2: SUNBURST PARTITION DENGAN ANIMASI
 */
function drawSunburst(data, containerId) {
    const width = 600;
    const radius = width / 2;

    const svg = d3.select(containerId)
        .append("svg")
        .attr("viewBox", [-radius, -radius, width, width]);

    const hierarchy = d3.hierarchy(data)
        .sum(d => 1) 
        .sort((a, b) => b.value - a.value);

    const root = d3.partition()
        .size([2 * Math.PI, radius])(hierarchy);

    const arc = d3.arc()
        .startAngle(d => d.x0)
        .endAngle(d => d.x1)
        .padAngle(d => Math.min((d.x1 - d.x0) / 2, 0.005))
        .padRadius(radius / 2)
        .innerRadius(d => d.y0)
        .outerRadius(d => d.y1 - 1);

    // 1. Gambar Busur dengan Animasi Transisi
    svg.append("g")
      .selectAll("path")
      .data(root.descendants().filter(d => d.depth))
      .join("path")
        .attr("fill", d => {
            if (d.depth === 1) return "#3a86ff";
            if (d.depth === 2) return "#8338ec";
            return "#ff006e";
        })
        .style("cursor", "pointer")
        .append("title")
        .text(d => `${d.ancestors().map(d => d.data.name).reverse().join(" > ")}\nJumlah: ${d.value}`);

    // LOGIKA ANIMASI: Menggerakkan sudut busur dari 0 ke posisi akhir
    svg.selectAll("path")
        .transition()
        .duration(1500)
        .delay((d, i) => i * 2) // Memberi efek muncul bergantian
        .attrTween("d", function(d) {
            const i = d3.interpolate({x0: 0, x1: 0}, d);
            return function(t) {
                return arc(i(t));
            };
        });

    // 2. Munculkan Teks Label setelah animasi selesai
    svg.append("g")
        .attr("pointer-events", "none")
        .attr("text-anchor", "middle")
        .style("user-select", "none")
      .selectAll("text")
      .data(root.descendants().filter(d => d.depth && (d.y0 + d.y1) / 2 * (d.x1 - d.x0) > 10))
      .join("text")
        .attr("transform", function(d) {
            const x = (d.x0 + d.x1) / 2 * 180 / Math.PI;
            const y = (d.y0 + d.y1) / 2;
            return `rotate(${x - 90}) translate(${y},0) rotate(${x > 90 && x < 270 ? 180 : 0})`;
        })
        .attr("dy", "0.35em")
        .style("fill", "white")
        .style("font-size", "9px")
        .style("opacity", 0) // Mulai dari transparan
        .text(d => d.data.name)
        .transition()
        .delay(1600) // Muncul setelah busur selesai melingkar
        .style("opacity", 1);
}