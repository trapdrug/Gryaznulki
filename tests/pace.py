"""Estimate campaign time from guided travel on the real nine silhouettes.
This is a configurable pointer model, not a human playtest.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright

sweep = """([id, level, boosts]) => {
  const w = createWash(id,images[id],level);
  let length=0,strokes=0,tools=0,prev=-1;
  for(let pass=0; pass<40; pass++){
    const s=w.status();
    if(s.finished) return {length,strokes,tools};
    const t=s.next, r=w.toolRadius(t,boosts);
    if(t!==prev) tools++;
    prev=t;
    // Scan bands with a little overlap, skipping empty stretches.
    const spacing=Math.floor(r*1.25);
    for(let y=0;y<H;y+=spacing){
      let left=W,right=-1;
      for(let j=y*W; j<Math.min(N,(y+spacing)*W);j++) {
        if(w.target(j,s)) {left=Math.min(left,j%W);right=Math.max(right,j%W);}
      }
      if(right<left) continue;
      const center=y+spacing/2;
      w.beginStroke(left-r,center);
      w.stroke(right+r,center,t,boosts);
      length+=right-left+2*r;
      strokes++;
    }
  }
  throw Error("Incomplete: "+id+" / "+level);
}"""

def estimate(records, speed, pause, tool):
    return sum(r["length"]/speed+r["strokes"]*pause+r["tools"]*tool+3
               for r in records)/60

if __name__=="__main__":
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome")
        p=browser.new_page()
        p.goto((Path(__file__).resolve().parents[1]/"index.html").as_uri())
        p.wait_for_selector("#tools .selected")
        # Rotate the first eight to measure each of them at each difficulty.
        # The final guest always goes last. A new account starts with no boosts.
        for boosts in ([],["soap","towel","shampoo","foam"]):
            final=p.evaluate(sweep,[8,8,boosts])
            runs=[[p.evaluate(sweep,[(i+offset)%8,i,boosts if i else []])
                   for i in range(8)] + [final] for offset in range(8)]
            print("Boosts",boosts,"strokes by level (mean)",
                  [round(sum(r[i]["strokes"] for r in runs)/len(runs)) for i in range(9)],flush=True)
            # 220–440 cells/s is half to one full silhouette per second.
            # Include slower deliberate play as a sensitivity check.
            for speed in [110,220,330,440]:
                times=[estimate(records,speed,.4,2.7) for records in runs]
                print(speed,"cells/s",round(min(times),1),"-",round(max(times),1),"minutes",flush=True)
        browser.close()
