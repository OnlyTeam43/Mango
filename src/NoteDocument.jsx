import React, {useState} from "react";
import {Marked} from "marked";
import katex from "katex";
import "katex/dist/katex.min.css";
import "./notes.css";

const parser = new Marked({
  breaks:true, gfm:true,
  extensions:[{
    name:"formula",level:"inline",
    start(src){return src.search(/\$|\\[([]/)},
    tokenizer(src){
      const hit=/^\$\$([\s\S]+?)\$\$/.exec(src) || /^\\\[([\s\S]+?)\\\]/.exec(src)
        || /^\\\((.+?)\\\)/.exec(src) || /^\$(?!\s)([^\n$]*?\S)\$(?!\d)/.exec(src);
      if(hit) return {type:"formula",raw:hit[0],text:hit[1],display:src.startsWith("$$")||src.startsWith("\\[")};
    }
  }]
});

function Formula({text,display}){
  try {
    const html = katex.renderToString(text,{trust:false,displayMode:display,maxExpand:250,maxSize:12});
    return <span dangerouslySetInnerHTML={{__html:html}}/>;
  } catch {
    return <code title="Check the LaTeX expression">{text}</code>;
  }
}
function number(text){
  const value=text.trim().replace(/^[₹$€£]\s*/,"").replace(/%$/,"");
  return /^[-+]?(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(value) ? Number(value.replaceAll(",","")) : NaN;
}
function DataTable({table,chart}){
  const {header,rows,align}=table;
  const metrics=header.map((_,i)=>i).filter(i=>i>0 && rows.length && rows.every(row=>Number.isFinite(number(row[i]?.text||""))));
  const [show,toggle]=useState(chart);
  const [chosen,choose]=useState();
  const metric=metrics.includes(chosen)?chosen:metrics[0];
  const values=rows.map(row=>number(row[metric]?.text||""));
  const max=Math.max(0,...values),min=Math.min(0,...values);
  const scale=x=>100*(x-min)/(max-min||1);
  const cells=(row,Cell)=>row.map((cell,i)=><Cell key={i} style={{textAlign:align[i]||"left"}}>{render(cell.tokens)}</Cell>);
  return <div className="note-data">
    {metrics.length>0 ? <div className="note-controls">
      <button type="button" aria-pressed={show} onClick={()=>toggle(!show)}>{show?"Hide chart":"Show chart"}</button>
      {show && (metrics.length>1?<select aria-label="Chart value" value={metric} onChange={e=>choose(+e.target.value)}>{metrics.map(i=><option key={i} value={i}>{header[i].text}</option>)}</select>:<strong>{header[metric].text}</strong>)}
    </div>:chart?<small>Use a label column followed by a numeric column to draw a chart.</small>:null}
    {show && metrics.length>0 && <figure aria-label={header[metric].text}>{rows.map((row,i)=><div className="note-bar" key={i}>
      <span>{row[0].text}</span><div><i style={{left:scale(Math.min(0,values[i]))+"%",width:Math.abs(scale(values[i])-scale(0))+"%",background:values[i]<0?"#be5143":undefined}}/></div><b>{row[metric].text}</b>
    </div>)}</figure>}
    <div className="note-scroll" tabIndex={0} role="region" aria-label="Scrollable table"><table>
      <thead><tr>{cells(header,"th")}</tr></thead>
      <tbody>{rows.map((row,i)=><tr key={i}>{cells(row,"td")}</tr>)}</tbody>
    </table></div>
  </div>
}

// Render only known tokens as React elements. Raw note HTML stays text.
function render(tokens){
  let chart=false;
  return tokens.map((token,i)=>{
    const children=()=>token.tokens?render(token.tokens):token.text;
    switch(token.type){
      case "space": return null;
      case "paragraph":
        if(token.text.trim()==="[chart]" && tokens.slice(i+1).find(x=>x.type!=="space")?.type==="table"){chart=true;return null;}
        return <p key={i}>{children()}</p>;
      case "table":{
        const plot=chart;
        chart=false;
        return <DataTable key={i} table={token} chart={plot}/>;
      }
      case "heading":return React.createElement("h"+token.depth,{key:i},children());
      case "br":return <br key={i}/>;
      case "hr":return <hr key={i}/>;
      case "strong":case "em":case "del":case "blockquote":return React.createElement(token.type,{key:i},children());
      case "list":return React.createElement(token.ordered?"ol":"ul",{key:i},token.items.map((item,j)=><li key={j}>{render(item.tokens)}</li>));
      case "code":return <pre key={i}><code>{token.text}</code></pre>;
      case "codespan":return <code key={i}>{token.text}</code>;
      case "link":return /^(https?:\/\/|mailto:|tel:)/i.test(token.href)?<a key={i} href={token.href} target="_blank" rel="noopener noreferrer">{children()}</a>:children();
      case "formula":return <Formula key={i} text={token.text} display={token.display}/>;
      case "text":return token.tokens?children():token.raw;
      default:return token.text||token.raw;
    }
  });
}
export default function NoteDocument({text}){
  try {
    return <div className="note-doc">{render(parser.lexer(text||""))}</div>;
  }catch{
    return <div style={{whiteSpace:"pre-wrap"}}>{text}</div>;
  }
}
