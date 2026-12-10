// Batch 3 — Developer tools (58). Original implementations on TK scaffolds.
(function () {
"use strict";
function esc(s){return TK.esc(s);}
function b64enc(t){var b=new TextEncoder().encode(t),s="";b.forEach(function(x){s+=String.fromCharCode(x);});return btoa(s);}
function b64dec(t){var clean=String(t).replace(/\s/g,"");if(clean.length%4===1||/[^A-Za-z0-9+/=]/.test(clean)||(clean.indexOf("=")>=0&&!/={1,2}$/.test(clean)))throw new Error("Invalid Base64: check the length (must be a multiple of 4 with padding) and that only A-Z, a-z, 0-9, + / and = padding are used.");var bin;try{bin=atob(clean);}catch(e){throw new Error("Invalid Base64 input: "+e.message);}var b=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)b[i]=bin.charCodeAt(i);return new TextDecoder().decode(b);}
function b64urlEncStr(s){return b64enc(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function b64urlDecStr(s){s=String(s).replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return b64dec(s);}
function hexToRgb(h){h=h.replace("#","");if(h.length===3)h=h.split("").map(function(c){return c+c;}).join("");var n=parseInt(h,16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function rgbToHex(r,g,b){return "#"+[r,g,b].map(function(v){return("0"+Math.round(Math.max(0,Math.min(255,v))).toString(16)).slice(-2);}).join("").toUpperCase();}
function rgbToHsl(r,g,b){r/=255;g/=255;b/=255;var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn,h=0,s=0;if(d){s=l>0.5?d/(2-mx-mn):d/(mx+mn);if(mx===r)h=((g-b)/d+(g<b?6:0));else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;}return{h:h,s:s*100,l:l*100};}
function hslToRgb(h,s,l){h=((h%360)+360)%360/360;s/=100;l/=100;if(s===0){var v=Math.round(l*255);return{r:v,g:v,b:v};}var q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;function f(t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;}return{r:Math.round(f(h+1/3)*255),g:Math.round(f(h)*255),b:Math.round(f(h-1/3)*255)};}
function luminance(r,g,b){function f(c){c/=255;return c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4);}return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);}
function contrastRatio(a,b){var c1=hexToRgb(a),c2=hexToRgb(b);var l1=luminance(c1.r,c1.g,c1.b),l2=luminance(c2.r,c2.g,c2.b);var hi=Math.max(l1,l2),lo=Math.min(l1,l2);return Math.round((hi+0.05)/(lo+0.05)*100)/100;}
function mdRender(t){
 function inl(s){return esc(s).replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>").replace(/\*([^*]+)\*/g,"<em>$1</em>").replace(/`([^`]+)`/g,"<code>$1</code>").replace(/\[([^\]]+)\]\(((?:[^()]|\([^()]*\))+)\)/g,function(m,text,url){url=url.trim();if(/^\s*(javascript|data|vbscript):/i.test(url))return text+" ("+url.replace(/[<>"']/g,"")+" — link blocked for safety)";return '<a href="'+url.replace(/"/g,"%22")+'">'+text+"</a>";});} // balanced one level of parens in the URL; dangerous schemes are not linked
 var out=[],inList=false,inCode=false,codeBuf=[];
 var mdLines=String(t).split("\n");
 for(var mi=0;mi<mdLines.length;mi++){
  var ml=mdLines[mi];
  if(/^\s*\|.*\|\s*$/.test(ml)&&mi+1<mdLines.length&&/^\s*\|[\s:|-]+\|\s*$/.test(mdLines[mi+1])&&/-/.test(mdLines[mi+1])){
   if(inList){out.push("</ul>");inList=false;}
   var cells=function(row){return row.trim().replace(/^\||\|$/g,"").split("|").map(function(x){return inl(x.trim());});};
   var head=cells(ml);mi++;
   var bodyRows=[];while(mi+1<mdLines.length&&/^\s*\|.*\|\s*$/.test(mdLines[mi+1])){mi++;bodyRows.push(cells(mdLines[mi]));}
   out.push("<table><thead><tr>"+head.map(function(h){return "<th>"+h+"</th>";}).join("")+"</tr></thead><tbody>"+bodyRows.map(function(r){return "<tr>"+r.map(function(c){return "<td>"+c+"</td>";}).join("")+"</tr>";}).join("")+"</tbody></table>");
   continue;
  }
 }
 mdLines.forEach(function(l){
  if(/^```/.test(l)){if(inCode){out.push("<pre><code>"+esc(codeBuf.join("\n"))+"</code></pre>");codeBuf=[];inCode=false;}else inCode=true;return;}
  if(inCode){codeBuf.push(l);return;}
  var m;
  if((m=l.match(/^(#{1,6})\s+(.*)/))){if(inList){out.push("</ul>");inList=false;}out.push("<h"+m[1].length+">"+inl(m[2])+"</h"+m[1].length+">");}
  else if(/^\s*[-*]\s+/.test(l)){if(!inList){out.push("<ul>");inList=true;}out.push("<li>"+inl(l.replace(/^\s*[-*]\s+/,""))+"</li>");}
  else if(/^\s*\d+\.\s+/.test(l)){out.push("<p>"+inl(l)+"</p>");}
  else if(l.trim()===""){if(inList){out.push("</ul>");inList=false;}}
  else out.push("<p>"+inl(l)+"</p>");
 });
 if(inCode)out.push("<pre><code>"+esc(codeBuf.join("\n"))+"</code></pre>");
 if(inList)out.push("</ul>");
 return out.join("\n");
}
function ipToInt(ip){var p=String(ip).trim().split(".");if(p.length!==4)throw new Error("Enter a valid IPv4 address.");return p.reduce(function(a,o){var n=Number(o);if(!Number.isInteger(n)||n<0||n>255)throw new Error("Invalid octet: "+o);return a*256+n;},0)>>>0;}
function intToIp(n){return[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255].join(".");}
function parseCidr(c){var m=String(c).trim().match(/^(\d+\.\d+\.\d+\.\d+)\/(\d{1,2})$/);if(!m)throw new Error("Enter CIDR like 192.168.1.0/24");var bits=+m[2];if(bits<0||bits>32)throw new Error("Prefix must be 0-32");var ip=ipToInt(m[1]);var mask=bits===0?0:(0xFFFFFFFF<<(32-bits))>>>0;return{ip:ip,bits:bits,mask:mask,net:(ip&mask)>>>0};}
// ---------- Regex patterns library ----------
var REGEX_PATTERNS=[
 {name:"Email address",pattern:"[^\\s@]+@[^\\s@]+\\.[^\\s@]+",desc:"Matches a simple email shape only. It does NOT catch: quoted local parts, internationalised addresses, missing-TLD intranet addresses, or addresses that look right but have no mailbox. Use it for form hints, never as proof an address exists."},
 {name:"URL (http/https)",pattern:"https?:\\/\\/[^\\s]+",desc:"Matches http or https URLs up to the next whitespace."},
 {name:"IPv4 address",pattern:"\\b(?:(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\b",desc:"Range-checked: every octet is 0-255, so 999.999.999.999 does NOT match (the old \\d{1,3} version blessed it)."},
 {name:"Date YYYY-MM-DD",pattern:"\\d{4}-\\d{2}-\\d{2}",desc:"Matches an ISO-style calendar date with zero-padded month and day."},
 {name:"Time HH:MM (24h)",pattern:"(?:[01]\\d|2[0-3]):[0-5]\\d",desc:"Matches a 24-hour clock time from 00:00 to 23:59."},
 {name:"Hex colour",pattern:"#[0-9a-fA-F]{3,4}\\b|#[0-9a-fA-F]{6}\\b|#[0-9a-fA-F]{8}\\b",desc:"Matches 3, 4, 6 or 8-digit hex colours (#RGB, #RGBA, #RRGGBB, #RRGGBBAA) such as #FF5C38."},
 {name:"Slug",pattern:"^[a-z0-9]+(?:-[a-z0-9]+)*$",desc:"Lowercase words joined by single hyphens — the shape used in URL slugs."},
 {name:"Username",pattern:"^[a-zA-Z0-9_]{3,16}$",desc:"Three to sixteen letters, digits or underscores."},
 {name:"Strong password",pattern:"^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$",desc:"At least eight characters with lower, upper, digit and symbol — enforced with lookaheads."},
 {name:"Indian mobile",pattern:"^[6-9]\\d{9}$",desc:"Ten-digit Indian mobile numbers, which start with 6, 7, 8 or 9."},
 {name:"PAN card",pattern:"^[A-Z]{5}[0-9]{4}[A-Z]$",desc:"Five letters, four digits and one letter — the Indian PAN format."},
 {name:"Pincode (India)",pattern:"^[1-9][0-9]{5}$",desc:"Six-digit Indian PIN code that does not start with zero."},
 {name:"UUID",pattern:"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}",desc:"The canonical 8-4-4-4-12 hyphenated UUID shape."},
 {name:"HTML tag",pattern:"<[^>]+>",desc:"Matches anything that looks like an HTML tag. Useful for quick stripping, not parsing."},
 {name:"Hashtag",pattern:"#[A-Za-z0-9_]+",desc:"A hash followed by word characters."},
 {name:"Mention",pattern:"@[A-Za-z0-9_.]+",desc:"An @-mention made of word characters and dots."},
 {name:"Credit card (generic)",pattern:"\\b(?:\\d[ -]*?){13,16}\\b",desc:"Thirteen to sixteen digits, optionally separated by spaces or dashes. Always run a Luhn check too."},
 {name:"Semantic version",pattern:"\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?",desc:"MAJOR.MINOR.PATCH with an optional pre-release suffix."},
 {name:"Whitespace run",pattern:"\\s+",desc:"One or more whitespace characters — handy for collapsing spacing."},
 {name:"Words",pattern:"\\b[\\w']+\\b",desc:"Whole words including apostrophes, using word boundaries."},
 {name:"Numbers (with decimals)",pattern:"-?\\d+(?:\\.\\d+)?",desc:"Integers and decimals with an optional leading minus."},
 {name:"File extension",pattern:"\\.([A-Za-z0-9]+)$",desc:"Captures the extension at the end of a file name in group 1."},
 {name:"Quoted string",pattern:"\"[^\"]*\"|'[^']*'",desc:"Matches a double- or single-quoted string without escapes."},
 {name:"MAC address",pattern:"(?:[0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}",desc:"Six colon-separated hex byte pairs."}
];
TK.register("regex-patterns-library",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Search patterns</span><input class="q" placeholder="email, date, colour…"></label><div class="list"></div><label class="fld"><span>Test text for the selected pattern</span><textarea class="txt" rows="4" placeholder="Paste text to test…"></textarea></label><div class="note"></div></div>');
 root.appendChild(wrap);
 var list=wrap.querySelector(".list"),note=wrap.querySelector(".note"),cur=REGEX_PATTERNS[0];
 function draw(){var q=wrap.querySelector(".q").value.toLowerCase();list.innerHTML="";REGEX_PATTERNS.filter(function(p){return !q||(p.name+" "+p.desc).toLowerCase().indexOf(q)>=0;}).forEach(function(p){var d=TK.el('<div class="stat" style="text-align:left;cursor:pointer"><strong>'+esc(p.name)+'</strong><code>'+esc(p.pattern)+'</code><p>'+esc(p.desc)+'</p></div>');d.addEventListener("click",function(){cur=p;test();});list.appendChild(d);});}
 function test(){try{var re=new RegExp(cur.pattern,"g");var m=wrap.querySelector(".txt").value.match(re)||[];note.textContent=cur.name+": "+m.length+" match(es)"+(m.length?": "+m.slice(0,8).join(" | "):"");}catch(e){note.textContent="⚠ "+e.message;}}
 wrap.querySelector(".q").addEventListener("input",draw);wrap.querySelector(".txt").addEventListener("input",test);draw();
},{patterns:REGEX_PATTERNS,find:function(q){return REGEX_PATTERNS.filter(function(p){return (p.name+" "+p.desc).toLowerCase().indexOf(String(q).toLowerCase())>=0;});}});
// ---------- Encoders (six dedicated pages) ----------
TK.register("base64-encoder",function(root){TK.textTool(root,{placeholder:"Text to encode…",live:true,actions:[{label:"Encode to Base64",run:b64enc}]});},b64enc);
TK.register("base64-decoder",function(root){TK.textTool(root,{placeholder:"Paste Base64…",live:true,actions:[{label:"Decode from Base64",run:b64dec}]});},b64dec);
function urlEnc(t){return encodeURIComponent(t);} function urlDec(t){try{return decodeURIComponent(t);}catch(e){throw new Error("Malformed percent-encoding (a bare % or bad %XX sequence): "+e.message);}}
TK.register("url-encoder-tool",function(root){TK.textTool(root,{live:true,actions:[{label:"Encode URL component",run:urlEnc},{label:"Encode full URL",run:function(t){return encodeURI(t);}}]});},urlEnc);
TK.register("url-decoder-tool",function(root){TK.textTool(root,{live:true,actions:[{label:"Decode URL component",run:urlDec},{label:"Decode full URL",run:function(t){return decodeURI(t);}}]});},urlDec);
function htmlEnc(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
function htmlDec(t){var ta=document.createElement("textarea");ta.innerHTML=t;return ta.value;}
TK.register("html-encoder-tool",function(root){TK.textTool(root,{live:true,actions:[{label:"Encode HTML entities",run:htmlEnc}]});},htmlEnc);
TK.register("html-decoder-tool",function(root){TK.textTool(root,{live:true,actions:[{label:"Decode HTML entities",run:htmlDec}]});},htmlDec);
// ---------- Unix timestamp ----------
function tsConvert(v){var n=Number(v);if(!isFinite(n)){var dp=Date.parse(String(v));if(isNaN(dp))throw new Error("Enter a numeric timestamp or a valid ISO date.");n=dp;return{sec:Math.floor(n/1000),ms:n,iso:new Date(n).toISOString(),utc:new Date(n).toUTCString(),local:new Date(n).toString()};}var ms=Math.abs(n)<1e11?n*1000:n;var d=new Date(ms);if(isNaN(d.getTime()))throw new Error("Timestamp out of range.");return{sec:Math.floor(d.getTime()/1000),ms:d.getTime(),iso:d.toISOString(),utc:d.toUTCString(),local:d.toString()};}
TK.register("unix-timestamp-tool",function(root){
 var wrap=TK.el('<div><div class="stat-grid"><div class="stat"><strong class="now-s">–</strong><span>Current epoch (seconds)</span></div><div class="stat"><strong class="now-ms">–</strong><span>Current epoch (milliseconds)</span></div></div><label class="fld"><span>Timestamp (seconds or milliseconds) or ISO date</span><input class="v" placeholder="1765000000"></label><div class="btn-row"><button type="button" class="btn primary go">Convert</button></div><div class="calc-result res"></div></div>');
 root.appendChild(wrap);
 function tick(){var n=Date.now();var a=wrap.querySelector(".now-s"),b=wrap.querySelector(".now-ms");if(a)a.textContent=Math.floor(n/1000);if(b)b.textContent=n;}
 tick();var iv=setInterval(tick,1000);if(typeof MutationObserver!=="undefined"){/* jsdom safe */}
 wrap.querySelector(".go").addEventListener("click",function(){var v=wrap.querySelector(".v").value.trim();var res=wrap.querySelector(".res");try{var r=isNaN(Number(v))?tsConvert(new Date(v).getTime()):tsConvert(v);res.innerHTML="<p><strong>ISO:</strong> "+esc(r.iso)+"</p><p><strong>UTC:</strong> "+esc(r.utc)+"</p><p><strong>Local:</strong> "+esc(r.local)+"</p><p><strong>Seconds:</strong> "+r.sec+" &nbsp; <strong>Milliseconds:</strong> "+r.ms+"</p>";}catch(e){res.innerHTML='<p class="err">⚠ '+esc(e.message)+"</p>";}});
},tsConvert);
// ---------- YAML formatter (common subset) ----------
function yamlScalar(v){if(v==="")return v;if(/^(true|false)$/i.test(v))return v.toLowerCase();if(/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)&&!/^-?\d+\.\d*0$/.test(v))return v;if(/^-?\d/.test(v))return JSON.stringify(v);return v;} // numeric-looking values that are not canonical numbers (00123, 1.20) stay quoted so their type/text survives
function yamlFormat(t){
 var lines=String(t).replace(/\t/g,"  ").split("\n");var out=[];
 lines.forEach(function(raw){
  var line=raw.replace(/\s+$/,"");if(!line.trim()||line.trim().indexOf("#")===0){out.push(line.trim());return;}
  var indent=line.length-line.trimStart().length;var level=Math.round(indent/2);var body=line.trim();
  var m=body.match(/^(-\s*)?([^:\n]+):\s*(.*)$/);
  if(m&&body.indexOf("- ")!==0||m&&m[2]){ /* map line */ }
  if(/^-/.test(body)){out.push("  ".repeat(level)+"- "+body.replace(/^-\s*/,"").trim());return;}
  var ci=body.indexOf(":");
  if(ci>0){var k=body.slice(0,ci).trim(),v=body.slice(ci+1).trim();out.push("  ".repeat(level)+k+":"+(v?" "+yamlScalar(v):""));}
  else out.push("  ".repeat(level)+body);
 });
 return out.join("\n");
}
function yamlParseSimple(t){
 var root={},stack=[{obj:root,indent:-1}];
 String(t).split("\n").forEach(function(line){
  if(!line.trim()||line.trim().indexOf("#")===0)return;
  var indent=line.length-line.trimStart().length;var body=line.trim();
  if(body.indexOf("- ")===0){var top=stack[stack.length-1];if(!Array.isArray(top.obj)){/* attach list to last key handled by caller subset */}return;}
  var m=body.match(/^([^:]+):\s*(.*)$/);if(!m)throw new Error("Only mapping-style YAML (key: value) is supported in this subset.");
  while(stack.length>1&&indent<=stack[stack.length-1].indent)stack.pop();
  var parent=stack[stack.length-1].obj,key=m[1].trim(),val=m[2].trim();
  if(val===""){var child={};parent[key]=child;stack.push({obj:child,indent:indent});}
  else{var p=val;if(/^-?\d+(\.\d+)?$/.test(val))p=Number(val);else if(val==="true"||val==="false")p=val==="true";else if((val[0]==='"'&&val[val.length-1]==='"')||(val[0]==="'"&&val[val.length-1]==="'"))p=val.slice(1,-1);parent[key]=p;}
 });
 return root;
}
TK.register("yaml-formatter-tool",function(root){
 var p=TK.el('<p class="note">Handles the common subset: key: value maps, lists and nesting by indentation. Anchors, multiline strings and flow style are not reformatted.</p>');root.appendChild(p);
 TK.textTool(root,{placeholder:"name:  Asha\nage:31",actions:[{label:"Format YAML",run:yamlFormat},{label:"Validate subset",run:function(t){yamlParseSimple(t);return{out:yamlFormat(t),note:"✓ Parses as the supported YAML subset."};}}]});
},{format:yamlFormat,parse:yamlParseSimple});
// ---------- UA inspector / Browser info / Keyboard ----------
function parseUA(ua){
 ua=String(ua||"");
 var browser="Unknown",m;
 if(/Edg\//.test(ua))browser="Microsoft Edge";else if(/OPR\/|Opera/.test(ua))browser="Opera";else if(/Chrome\//.test(ua)&&!/Edg/.test(ua))browser="Google Chrome";else if(/Firefox\//.test(ua))browser="Mozilla Firefox";else if(/Safari\//.test(ua)&&!/Chrome/.test(ua))browser="Apple Safari";else if(/MSIE|Trident/.test(ua))browser="Internet Explorer";
 var os="Unknown";if(/Windows NT 10/.test(ua))os="Windows 10/11";else if(/Windows/.test(ua))os="Windows";else if(/Android/.test(ua))os="Android";else if(/iPhone|iPad|iPod/.test(ua))os="iOS";else if(/Mac OS X/.test(ua))os="macOS";else if(/Linux/.test(ua))os="Linux";
 var device=/Mobile|Android.*Mobile|iPhone/.test(ua)?"Mobile":(/iPad|Tablet/.test(ua)?"Tablet":"Desktop");
 var engine=/Edg\/|Chrome\/|OPR\//.test(ua)?"Blink (Chromium)":(/Firefox\//.test(ua)?"Gecko":(/AppleWebKit/.test(ua)?"WebKit":(/Gecko\//.test(ua)?"Gecko":"Unknown"))); // Safari is WebKit, full stop — Blink is the Chromium fork
 var ver=(ua.match(/(?:Chrome|Firefox|Safari|Edg|Version)\/([\d.]+)/)||[])[1]||"";
 return{browser:browser,version:ver,os:os,device:device,engine:engine,raw:ua};
}
TK.register("user-agent-inspector",function(root){
 var own="";try{own=navigator.userAgent||"";}catch(e){}
 TK.textTool(root,{placeholder:"Paste a user-agent string…",actions:[{label:"Inspect user agent",run:function(t){var r=parseUA(t);return JSON.stringify(r,null,2);}}]});
 var d=TK.el('<div class="fld"><span>Your own user agent</span><p><code>'+esc(own)+'</code></p><p>'+esc(JSON.stringify(parseUA(own)))+'</p></div>');root.appendChild(d);
},parseUA);
function browserInfo(){var o={};try{o.userAgent=navigator.userAgent;o.language=navigator.language;o.platform=navigator.platform;o.cookieEnabled=navigator.cookieEnabled;o.onLine=navigator.onLine;o.screenWidth=typeof screen!=="undefined"?screen.width:null;o.screenHeight=typeof screen!=="undefined"?screen.height:null;o.windowWidth=typeof window!=="undefined"?window.innerWidth:null;o.windowHeight=typeof window!=="undefined"?window.innerHeight:null;o.colorDepth=typeof screen!=="undefined"?screen.colorDepth:null;o.timezone=Intl.DateTimeFormat().resolvedOptions().timeZone;}catch(e){}return o;}
TK.register("browser-info-tool",function(root){
 var info=browserInfo();var rows=Object.keys(info).map(function(k){return"<tr><td>"+esc(k)+"</td><td>"+esc(String(info[k]))+"</td></tr>";}).join("");
 root.appendChild(TK.el('<div><table class="ref-table"><tbody>'+rows+"</tbody></table></div>"));
},browserInfo);
TK.register("keyboard-inspector",function(root){
 var wrap=TK.el('<div><div class="fld"><span>Click the box, then press any key</span><div class="kb-box" tabindex="0" style="border:1px dashed #888;padding:24px;text-align:center">Press a key here</div></div><table class="ref-table"><tbody><tr><td>key</td><td class="k-key">–</td></tr><tr><td>code</td><td class="k-code">–</td></tr><tr><td>keyCode</td><td class="k-code-num">–</td></tr><tr><td>Modifiers</td><td class="k-mod">–</td></tr></tbody></table></div>');
 root.appendChild(wrap);var box=wrap.querySelector(".kb-box");
 box.addEventListener("keydown",function(e){e.preventDefault();wrap.querySelector(".k-key").textContent=e.key;wrap.querySelector(".k-code").textContent=e.code;wrap.querySelector(".k-code-num").textContent=e.keyCode;wrap.querySelector(".k-mod").textContent=[e.ctrlKey?"Ctrl":"",e.altKey?"Alt":"",e.shiftKey?"Shift":"",e.metaKey?"Meta":""].filter(Boolean).join(" + ")||"none";box.textContent="Last key: "+e.key;});
},function(e){return{key:e.key,code:e.code,keyCode:e.keyCode};});
// ---------- Text binary / octal ----------
function textToBinary(t){return Array.from(new TextEncoder().encode(t)).map(function(b){return("0000000"+b.toString(2)).slice(-8);}).join(" ");}
function binaryToText(t){var bits=String(t).replace(/\s/g,"");if(/[^01]/.test(bits))throw new Error("Binary input may only contain 0 and 1.");if(bits.length%8)throw new Error("Binary length must be a multiple of 8.");var b=[];for(var i=0;i<bits.length;i+=8)b.push(parseInt(bits.substr(i,8),2));return new TextDecoder().decode(new Uint8Array(b));}
function textToOctal(t){return Array.from(new TextEncoder().encode(t)).map(function(b){return("00"+b.toString(8)).slice(-3);}).join(" ");}
function octalToText(t){var parts=String(t).trim().split(/\s+/).filter(Boolean);var b=parts.map(function(p){if(/[^0-7]/.test(p))throw new Error("Invalid octal digit in: "+p);var v=parseInt(p,8);if(v>255)throw new Error("Octal group "+p+" is "+v+", which is larger than one byte (max 377 octal / 255) — split it into byte-sized groups.");return v;});return new TextDecoder().decode(new Uint8Array(b));}
TK.register("text-binary-converter",function(root){TK.textTool(root,{actions:[{label:"Text → Binary",run:textToBinary},{label:"Binary → Text",run:binaryToText}]});},{textToBinary:textToBinary,binaryToText:binaryToText,encode:textToBinary,decode:binaryToText});
TK.register("text-octal-converter",function(root){TK.textTool(root,{actions:[{label:"Text → Octal",run:textToOctal},{label:"Octal → Text",run:octalToText}]});},{textToOctal:textToOctal,octalToText:octalToText,encode:textToOctal,decode:octalToText});
// ---------- JSONPath tester (real subset) ----------
function jsonPathQuery(data,path){
 path=String(path||"$").trim();if(path[0]!=="$")throw new Error("Path must start with $");
 var tokens=[],i=1;
 while(i<path.length){
  if(path.substr(i,2)===".."){i+=2;var rn=path.substr(i).match(/^[A-Za-z_$][\w$]*/);if(!rn)throw new Error("Expected a name after ..");tokens.push({t:"rec",name:rn[0]});i+=rn[0].length;}
  else if(path[i]==="."){i++;var nm=path.substr(i).match(/^[A-Za-z_$][\w$]*/);if(nm){tokens.push({t:"child",name:nm[0]});i+=nm[0].length;}else if(path[i]==="*"){tokens.push({t:"wild"});i++;}else throw new Error("Bad path at position "+i);}
  else if(path[i]==="["){var end=path.indexOf("]",i);if(end<0)throw new Error("Missing ]");var inner=path.slice(i+1,end).trim();
   if(inner==="*")tokens.push({t:"wild"});
   else if(/^-?\d+$/.test(inner))tokens.push({t:"index",n:Number(inner)});
   else if(inner[0]==="?"){var fm=inner.match(/^\?\(\s*@\.([\w$]+)\s*(==|!=|>=|<=|>|<)\s*(.+?)\s*\)$/);if(!fm)throw new Error("Filter subset: [?(@.field op value)] with ==,!=,>,<,>=,<=");var lit=fm[3];var val;if(/^'.*'$/.test(lit)||/^".*"$/.test(lit))val=lit.slice(1,-1);else if(lit==="true")val=true;else if(lit==="false")val=false;else val=Number(lit);tokens.push({t:"filter",field:fm[1],op:fm[2],val:val});}
   else if(/^'[^']*'$/.test(inner)||/^"[^"]*"$/.test(inner))tokens.push({t:"child",name:inner.slice(1,-1)});
   else throw new Error("Unsupported bracket segment: ["+inner+"]");
   i=end+1;}
  else throw new Error("Unexpected character at position "+i+": "+path[i]);
 }
 var current=[data];
 function collectRec(node,name,out){if(Array.isArray(node))node.forEach(function(x){collectRec(x,name,out);});else if(node&&typeof node==="object"){Object.keys(node).forEach(function(k){if(k===name)out.push(node[k]);collectRec(node[k],name,out);});}}
 tokens.forEach(function(tok){
  var next=[];
  current.forEach(function(node){
   if(tok.t==="child"){if(node&&typeof node==="object"&&tok.name in node)next.push(node[tok.name]);}
   else if(tok.t==="index"){if(Array.isArray(node)){var idx=tok.n<0?node.length+tok.n:tok.n;if(idx>=0&&idx<node.length)next.push(node[idx]);}}
   else if(tok.t==="wild"){if(Array.isArray(node))next=next.concat(node);else if(node&&typeof node==="object")Object.keys(node).forEach(function(k){next.push(node[k]);});}
   else if(tok.t==="rec"){collectRec(node,tok.name,next);}
   else if(tok.t==="filter"){var arr=Array.isArray(node)?node:[];arr.forEach(function(item){if(item&&typeof item==="object"){var v=item[tok.field];var ok=false;if(tok.op==="==")ok=v===tok.val;else if(tok.op==="!=")ok=v!==tok.val;else if(tok.op===">")ok=v>tok.val;else if(tok.op==="<")ok=v<tok.val;else if(tok.op===">=")ok=v>=tok.val;else if(tok.op==="<=")ok=v<=tok.val;if(ok)next.push(item);}});}
  });
  current=next;
 });
 return current;
}
TK.register("jsonpath-tester",function(root){
 var wrap=TK.el('<div><label class="fld"><span>JSON document</span><textarea class="doc" rows="6">{"store":{"book":[{"title":"A","price":5},{"title":"B","price":15}]}}</textarea></label><label class="fld"><span>JSONPath — supports $, .child, [n], [*], ..name and [?(@.field &gt; value)]</span><input class="path" value="$.store.book[*].title"></label><div class="btn-row"><button type="button" class="btn primary go">Run query</button></div><label class="fld"><span>Matches</span><textarea class="out" rows="6" readonly></textarea></label></div>');
 root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){try{var r=jsonPathQuery(JSON.parse(wrap.querySelector(".doc").value),wrap.querySelector(".path").value);wrap.querySelector(".out").value=JSON.stringify(r,null,2);}catch(e){wrap.querySelector(".out").value="⚠ "+e.message;}});
},jsonPathQuery);
// ---------- cURL parse / build + code generators ----------
function tokenizeCurl(cmd){
 var s=String(cmd).replace(/\\\n/g," ");var toks=[],cur="",q=null;
 for(var i=0;i<s.length;i++){var c=s[i];if(q){if(c===q)q=null;else if(c==="\\"&&q==='"'&&i+1<s.length)cur+=s[++i];else cur+=c;}else if(c==='"'||c==="'")q=c;else if(/\s/.test(c)){if(cur){toks.push(cur);cur="";}}else if(c==="\\"&&i+1<s.length)cur+=s[++i];else cur+=c;}
 if(cur)toks.push(cur);return toks;
}
function parseCurl(cmd){
 var toks=tokenizeCurl(cmd);if(toks[0]==="curl")toks.shift();
 var req={method:"GET",url:"",headers:{},data:null};
 for(var i=0;i<toks.length;i++){var t=toks[i];
  if(t==="-X"||t==="--request")req.method=(toks[++i]||"GET").toUpperCase();
  else if(t==="-H"||t==="--header"){var hv=toks[++i]||"";var ci=hv.indexOf(":");if(ci>0)req.headers[hv.slice(0,ci).trim()]=hv.slice(ci+1).trim();}
  else if(t==="-d"||t==="--data"||t==="--data-raw"||t==="--data-binary"){req.data=toks[++i]||"";if(req.method==="GET")req.method="POST";}
  else if(t==="-u"||t==="--user"){req.auth=toks[++i]||"";}
  else if(t.indexOf("-")===0){/* skip unknown flags */}
  else if(!req.url)req.url=t;
 }
 return req;
}
function buildCurl(req){
 var parts=["curl"];
 if(req.method&&req.method!=="GET")parts.push("-X "+req.method);
 parts.push("'"+String(req.url||"").replace(/'/g,"'\\''")+"'");
 Object.keys(req.headers||{}).forEach(function(k){parts.push("-H '"+k+": "+String(req.headers[k]).replace(/'/g,"'\\''")+"'");});
 if(req.data)parts.push("-d '"+String(req.data).replace(/'/g,"'\\''")+"'");
 return parts.join(" \\\n  ");
}
function buildFetch(req){
 var opts={method:req.method||"GET"};var hs=Object.keys(req.headers||{});
 var lines=["fetch('"+(req.url||"")+"', {"];
 lines.push("  method: '"+opts.method+"',");
 if(hs.length){lines.push("  headers: { "+hs.map(function(k){return"'"+k+"': '"+req.headers[k]+"'";}).join(", ")+" },");}
 if(req.data)lines.push("  body: "+(tryJsonStr(req.data)?JSON.stringify(req.data):"'"+req.data+"'"));
 lines.push("})");lines.push("  .then(function (r) { return r.json(); })");lines.push("  .then(function (data) { console.log(data); });");
 return lines.join("\n");
 function tryJsonStr(d){try{JSON.parse(d);return true;}catch(e){return false;}}
}
function buildAxios(req){
 var cfg={method:(req.method||"GET").toLowerCase(),url:req.url||"",headers:req.headers||{}};
 if(req.data){try{cfg.data=JSON.parse(req.data);}catch(e){cfg.data=req.data;}}
 return "const axios = require('axios');\n\naxios("+JSON.stringify(cfg,null,2)+")\n  .then(function (res) { console.log(res.data); })\n  .catch(function (err) { console.error(err); });";
}
function buildPython(req){
 var lines=["import requests","","response = requests."+(req.method||"GET").toLowerCase()+"("];
 lines.push("    '"+(req.url||"")+"',");
 var hs=Object.keys(req.headers||{});if(hs.length)lines.push("    headers={"+hs.map(function(k){return"'"+k+"': '"+req.headers[k]+"'";}).join(", ")+"},");
 if(req.data){try{lines.push("    json="+JSON.stringify(JSON.parse(req.data))+",");}catch(e){lines.push("    data='"+req.data+"',");}}
 lines.push(")");lines.push("print(response.status_code)");lines.push("print(response.text)");
 return lines.join("\n");
}
function buildHttpie(req){
 var parts=["http"];if(req.method&&req.method!=="GET")parts.push(req.method);parts.push(req.url||"");
 Object.keys(req.headers||{}).forEach(function(k){parts.push(k+":"+req.headers[k]);});
 if(req.data){try{var o=JSON.parse(req.data);Object.keys(o).forEach(function(k){parts.push(k+"="+(typeof o[k]==="string"?o[k]:JSON.stringify(o[k])));});}catch(e){parts.push("--raw '"+req.data+"'");}}
 return parts.join(" ");
}
var CURL_FNS={parse:parseCurl,build:buildCurl,fetch:buildFetch,axios:buildAxios,python:buildPython,httpie:buildHttpie};
TK.register("curl-converter",function(root){
 TK.textTool(root,{placeholder:"curl https://api.example.com/users -H 'Accept: application/json'",actions:[
  {label:"Convert to fetch()",run:function(t){return buildFetch(parseCurl(t));}},
  {label:"Convert to Axios",run:function(t){return buildAxios(parseCurl(t));}},
  {label:"Convert to Python requests",run:function(t){return buildPython(parseCurl(t));}}]});
},CURL_FNS);
function requestForm(root,genFn,title){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Method</span><select class="m"><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select></label><label class="fld grow"><span>URL</span><input class="u" value="https://api.example.com/users"></label></div><label class="fld"><span>Headers (one per line, Name: value)</span><textarea class="h" rows="3">Content-Type: application/json</textarea></label><label class="fld"><span>Body (JSON, optional)</span><textarea class="b" rows="4">{"name":"Asha"}</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Generate</button></div><label class="fld"><span>'+esc(title)+'</span><textarea class="out" rows="9" readonly></textarea></label></div>');
 root.appendChild(wrap);
 function read(){var headers={};wrap.querySelector(".h").value.split("\n").forEach(function(l){var i=l.indexOf(":");if(i>0)headers[l.slice(0,i).trim()]=l.slice(i+1).trim();});return{method:wrap.querySelector(".m").value,url:wrap.querySelector(".u").value.trim(),headers:headers,data:wrap.querySelector(".b").value.trim()||null};}
 function go(){wrap.querySelector(".out").value=genFn(read());}
 wrap.querySelector(".go").addEventListener("click",go);go();
 return{read:read};
}
TK.register("curl-generator",function(root){requestForm(root,buildCurl,"cURL command");},buildCurl);
TK.register("fetch-code-generator",function(root){requestForm(root,buildFetch,"fetch() code");},buildFetch);
TK.register("axios-code-generator",function(root){requestForm(root,buildAxios,"Axios code");},buildAxios);
TK.register("httpie-generator",function(root){requestForm(root,buildHttpie,"HTTPie command");},buildHttpie);
// ---------- References ----------
var HTTP_HEADERS=[
 ["Accept","Tells the server which response media types the client can handle."],
 ["Accept-Encoding","Lists compression formats the client supports, such as gzip or br."],
 ["Authorization","Carries credentials, commonly a Bearer token or Basic credentials."],
 ["Cache-Control","Directives for caching behaviour in requests and responses."],
 ["Content-Type","The media type of the request or response body, e.g. application/json."],
 ["Content-Length","Size of the body in bytes."],
 ["Cookie","Sends stored cookies from the client to the server."],
 ["Set-Cookie","Server instruction to store a cookie on the client."],
 ["Host","The host and port the request is aimed at; required in HTTP/1.1."],
 ["User-Agent","Identifies the client software making the request."],
 ["Referer","The address of the page that linked to the requested resource."],
 ["Origin","The origin that initiated a cross-origin or POST request."],
 ["ETag","A version identifier for a resource, used for cache validation."],
 ["If-None-Match","Makes a request conditional on the ETag differing."],
 ["Last-Modified","When the resource was last changed, per the server."],
 ["Location","Target URL for a redirect or a newly created resource."],
 ["Retry-After","How long to wait before retrying, used with 429 and 503."],
 ["Access-Control-Allow-Origin","Which origins may read a cross-origin response."],
 ["X-Content-Type-Options","nosniff stops browsers guessing a different content type."],
 ["Strict-Transport-Security","Tells browsers to use HTTPS for future visits to the site."]
];
HTTP_HEADERS.push(
 ["Accept-Language","Languages the client prefers for the response."],["Accept-Charset","Character sets the client can handle (largely historical)."],["Connection","Controls whether the connection stays open after this transaction."],["Content-Encoding","Compression applied to the body, e.g. gzip or br."],["Content-Disposition","Tells the browser to download (attachment) or display (inline) the body, with a filename."],["Date","When the message was sent."],["Expires","When the response is considered stale (older caching header)."],["Pragma","Legacy cache control, e.g. no-cache."],["Trailer","Headers that follow a chunked body."],["Transfer-Encoding","How the body is framed on the wire, e.g. chunked."],["Upgrade","Asks to switch protocols, e.g. to a WebSocket."],["Via","Proxies the message passed through."],["Warning","Extra information about the message status (deprecated but still seen)."],
 ["Access-Control-Allow-Methods","Methods allowed for cross-origin requests."],["Access-Control-Allow-Headers","Headers allowed in cross-origin requests."],["Access-Control-Max-Age","How long a preflight result may be cached."],["Access-Control-Expose-Headers","Response headers scripts may read cross-origin."],["Vary","Response headers that change the stored variant, e.g. Accept-Encoding."],["Age","Seconds the response has been in a proxy cache."],["Allow","Methods a resource supports — sent with 405 responses."],["Server","Software the origin server identifies itself as."],["X-Frame-Options","Whether the page may be framed (clickjacking protection)."],["X-XSS-Protection","Legacy browser XSS filter toggle."],["Referrer-Policy","How much referrer information to send."],["Content-Security-Policy","Rules for which sources a page may load content from."],["Cross-Origin-Opener-Policy","Isolates the browsing context from cross-origin windows."],["Cross-Origin-Resource-Policy","Who may embed this resource."],["Permissions-Policy","Which browser features the page may use."],["If-Modified-Since","Conditional request: only send if changed since this date."],["If-Match","Conditional request: only proceed if the ETag matches."],["Range","Request only part of a resource (used for resumable downloads and media)."],["If-Range","Range request conditional on the resource not having changed."],["TE","Transfer encodings the client accepts."],["Forwarded","The original client/proxy chain (standardised X-Forwarded-For)."],["X-Forwarded-For","Client IP as seen through proxies (de facto standard)."],["X-Forwarded-Host","Original host through a proxy."],["X-Forwarded-Proto","Original protocol (http/https) through a proxy."],["X-Request-ID","Correlation ID for tracing a request across services."],["WWW-Authenticate","Authentication scheme the server demands — sent with 401."],["Proxy-Authenticate","Authentication demanded by a proxy — sent with 407."],["Authorization (Basic)","Base64 user:password — only safe over HTTPS."],["Authorization (Bearer)","An access token, common for APIs and OAuth 2.0."],["DNT","Legacy Do Not Track preference."],["Sec-Fetch-Site","Fetch metadata: same-origin, same-site, cross-site or none."],["Sec-Fetch-Mode","Fetch metadata: the request mode, e.g. navigate or cors."],["Sec-CH-UA","Client hint: browser brand list."],["Priority","Request importance hint (u=0 is highest)."],["Link","Relationships to other resources, e.g. preload or canonical."],["Set-Cookie (attributes)","Secure, HttpOnly, SameSite and Max-Age attributes ride on Set-Cookie."],["Clear-Site-Data","Tells the browser to clear cookies/storage for the site."],["Alt-Svc","Advertises the same service on another protocol, e.g. HTTP/3."],["Early-Data","Marks a request sent in TLS early data (0-RTT)."],["Save-Data","Client asks for lighter responses to save data."],["Device-Memory","Client hint: approximate device RAM in GB."]
);
TK.register("http-headers-reference",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Search headers</span><input class="q"></label><table class="ref-table"><thead><tr><th>Header</th><th>What it does</th></tr></thead><tbody class="tb"></tbody></table></div>');root.appendChild(wrap);
 function draw(){var q=wrap.querySelector(".q").value.toLowerCase();wrap.querySelector(".tb").innerHTML=HTTP_HEADERS.filter(function(r){return !q||(r[0]+" "+r[1]).toLowerCase().indexOf(q)>=0;}).map(function(r){return"<tr><td><code>"+esc(r[0])+"</code></td><td>"+esc(r[1])+"</td></tr>";}).join("");}
 wrap.querySelector(".q").addEventListener("input",draw);draw();
},{headers:HTTP_HEADERS,find:function(q){return HTTP_HEADERS.filter(function(r){return (r[0]+" "+r[1]).toLowerCase().indexOf(String(q).toLowerCase())>=0;});}});
var GIT_CMDS=[
 ["git init","Create a new repository in the current folder."],
 ["git clone <url>","Copy a remote repository onto your machine."],
 ["git status","Show modified, staged and untracked files."],
 ["git add <file>","Stage a file for the next commit; use . for everything."],
 ["git commit -m \"msg\"","Record staged changes with a message."],
 ["git push","Upload local commits to the remote branch."],
 ["git pull","Fetch and merge changes from the remote."],
 ["git fetch","Download remote changes without merging them."],
 ["git branch","List branches; with a name, create a new one."],
 ["git switch <branch>","Move to another branch (modern replacement for checkout)."],
 ["git merge <branch>","Merge another branch into the current one."],
 ["git log --oneline","Compact one-line-per-commit history."],
 ["git diff","Show unstaged changes in the working tree."],
 ["git diff --staged","Show changes that are staged for commit."],
 ["git restore <file>","Discard local changes to a file."],
 ["git stash","Shelve uncommitted changes; git stash pop brings them back."],
 ["git rebase <branch>","Replay your commits on top of another branch."],
 ["git cherry-pick <sha>","Apply one specific commit onto the current branch."],
 ["git tag v1.0.0","Mark the current commit with a version tag."],
 ["git remote -v","List configured remotes and their URLs."]
];
GIT_CMDS.push(
 ["git switch -c <branch>","Create a branch and switch to it (modern checkout -b)."],["git checkout -b <branch>","Create and switch to a branch (older spelling)."],["git branch -d <branch>","Delete a merged branch."],["git branch -a","List local and remote-tracking branches."],["git log --graph --oneline --all","Draw the branch graph for all branches."],["git log -p","History with the full diff of each commit."],["git show <sha>","Show one commit and its diff."],["git blame <file>","Who last changed each line of a file."],["git bisect start","Binary-search history for the commit that introduced a bug."],["git revert <sha>","Undo a commit by creating a new opposite commit (safe for shared branches)."],["git reset --hard HEAD","Discard all uncommitted changes — destructive."],["git clean -fd","Delete untracked files and folders — destructive."],["git stash list","List stashed change sets."],["git stash pop","Re-apply the newest stash and drop it."],["git stash apply","Re-apply a stash but keep it in the list."],["git remote add <name> <url>","Register a new remote."],["git remote remove <name>","Remove a remote."],["git push -u origin <branch>","Push and set the upstream for future bare git push/pull."],["git push --tags","Push all local tags."],["git fetch --prune","Fetch and drop remote-tracking branches deleted upstream."],["git pull --rebase","Fetch, then replay local commits on top of upstream."],["git merge --no-ff <branch>","Force a merge commit even when a fast-forward is possible."],["git rebase -i HEAD~3","Interactively edit the last 3 commits."],["git cherry-pick --no-commit <sha>","Apply a commit's changes without committing them."],["git tag -a v1.0 -m \"msg\"","Create an annotated tag."],["git describe --tags","Name the most recent reachable tag."],["git diff HEAD","All changes (staged and unstaged) versus HEAD."],["git diff <a>..<b>","Changes between two commits or branches."],["git restore --staged <file>","Unstage a file, keeping its changes."],["git rm <file>","Delete a file and stage the deletion."],["git mv <old> <new>","Rename a tracked file."],["git config --global user.name","Set the name recorded on your commits."],["git config --list","Show every configuration value and its source."],["git init -b main","Create a repo whose first branch is main."],["git clone --depth 1 <url>","Shallow clone — latest snapshot only, much faster for big repos."],["git submodule update --init","Fetch and check out recorded submodules."],["git worktree add <path> <branch>","Check out another branch in a second folder."],["git shortlog -sn","Commit counts per author."],["git reflog","History of where HEAD has pointed — the recovery tool."],["git fsck","Check the object database for corruption."],["git gc","Garbage-collect and pack the repository."],["git archive HEAD","Export a snapshot tar/zip without history."],["git switch --detach <sha>","Inspect an old commit in detached HEAD state."]
);
TK.register("git-command-reference",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Search commands</span><input class="q"></label><table class="ref-table"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody class="tb"></tbody></table></div>');root.appendChild(wrap);
 function draw(){var q=wrap.querySelector(".q").value.toLowerCase();wrap.querySelector(".tb").innerHTML=GIT_CMDS.filter(function(r){return !q||(r[0]+" "+r[1]).toLowerCase().indexOf(q)>=0;}).map(function(r){return"<tr><td><code>"+esc(r[0])+"</code></td><td>"+esc(r[1])+"</td></tr>";}).join("");}
 wrap.querySelector(".q").addEventListener("input",draw);draw();
},{commands:GIT_CMDS,find:function(q){return GIT_CMDS.filter(function(r){return (r[0]+" "+r[1]).toLowerCase().indexOf(String(q).toLowerCase())>=0;});}});
// ---------- ASCII table ----------
function asciiRow(n){var ch=n===32?"(space)":(n===127?"DEL":(n<32||n===127?"":String.fromCharCode(n)));var names={0:"NUL",9:"TAB",10:"LF",13:"CR",27:"ESC",32:"SP",127:"DEL"};return{dec:n,hex:("0"+n.toString(16).toUpperCase()).slice(-2),oct:("00"+n.toString(8)).slice(-3),bin:("0000000"+n.toString(2)).slice(-8),char:ch,name:names[n]||(n<32?"CTRL":"")};}
TK.register("ascii-table-tool",function(root){
 var rows="";for(var i=0;i<128;i++){var r=asciiRow(i);rows+="<tr><td>"+r.dec+"</td><td>"+r.hex+"</td><td>"+r.oct+"</td><td>"+r.bin+"</td><td>"+esc(r.char||r.name)+"</td></tr>";}
 root.appendChild(TK.el('<div><p class="note">The full 7-bit ASCII set, codes 0–127, generated programmatically.</p><table class="ref-table"><thead><tr><th>Dec</th><th>Hex</th><th>Oct</th><th>Bin</th><th>Char</th></tr></thead><tbody>'+rows+"</tbody></table></div>"));
},asciiRow);
// ---------- Commit builder / GitHub parser ----------
function buildCommit(o){if(!o.description||!String(o.description).trim())throw new Error("A description is required — \"feat: \" with nothing after it is not a valid commit.");if(o.scope&&!/^[A-Za-z0-9._/-]+$/.test(o.scope))throw new Error("Scope may only contain letters, digits, dot, dash, underscore and slash.");var head=o.type+(o.scope?"("+o.scope+")":"")+(o.breaking?"!":"")+": "+o.description;var parts=[head];if(o.body)parts.push("",o.body);if(o.breaking&&o.breakingNote)parts.push("","BREAKING CHANGE: "+o.breakingNote);else if(o.breaking)parts.push("","BREAKING CHANGE: "+o.description);if(o.footer)parts.push("",o.footer);return parts.join("\n");}
TK.register("conventional-commit-builder",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Type</span><select class="t"><option>feat</option><option>fix</option><option>docs</option><option>style</option><option>refactor</option><option>perf</option><option>test</option><option>build</option><option>ci</option><option>chore</option><option>revert</option></select></label><label class="fld grow"><span>Scope (optional)</span><input class="s" placeholder="auth"></label><label class="chk"><input type="checkbox" class="br"> Breaking</label></div><label class="fld"><span>Description (imperative, lowercase, no full stop)</span><input class="d" placeholder="add token refresh"></label><label class="fld"><span>Body (optional)</span><textarea class="b" rows="3"></textarea></label><label class="fld"><span>Commit message</span><textarea class="out" rows="5" readonly></textarea></label></div>');root.appendChild(wrap);
 function up(){wrap.querySelector(".out").value=buildCommit({type:wrap.querySelector(".t").value,scope:wrap.querySelector(".s").value.trim(),description:wrap.querySelector(".d").value.trim()||"describe the change",body:wrap.querySelector(".b").value.trim(),breaking:wrap.querySelector(".br").checked});}
 wrap.addEventListener("input",up);wrap.addEventListener("change",up);up();
},buildCommit);
function parseGithubUrl(u){var s=String(u).trim();var m=s.match(/github\.com\/([^\/]+)\/([^\/\s#?]+)(?:\/(.*))?$/);if(!m)throw new Error("Not a recognisable GitHub URL.");var rest=(m[3]||"").split(/[?#]/)[0];var seg=rest?rest.split("/"):[];var out={owner:m[1],repo:m[2].replace(/\.git$/,""),branch:null,path:null,page:seg[0]||"repo home"};if(seg[0]==="tree"||seg[0]==="blob"){out.page=seg[0];out.branch=seg[1]||null;out.path=seg.slice(2).join("/")||null;out.branchNote="Branch is the first segment after "+seg[0]+" — ambiguous if the branch name itself contains slashes (e.g. feature/login).";}else if(["issues","pull","pulls","releases","actions","wiki","settings","commits","tags"].indexOf(seg[0])>=0){out.page=seg[0];out.path=rest;}return out;}
TK.register("github-url-parser",function(root){TK.textTool(root,{placeholder:"https://github.com/owner/repo/blob/main/src/app.js",actions:[{label:"Parse GitHub URL",run:function(t){return JSON.stringify(parseGithubUrl(t),null,2);}}]});},parseGithubUrl);
// ---------- SQL / CSV generators ----------
function sqlVal(v){if(v===null||v===undefined)return"NULL";if(typeof v==="number")return String(v);if(typeof v==="boolean")return v?"1":"0";if(typeof v==="object")return"'"+JSON.stringify(v).replace(/'/g,"''")+"'";return"'"+String(v).replace(/'/g,"''")+"'";} // objects/arrays are JSON-encoded, never "[object Object]"
function jsonToSqlInsert(jsonText,table){
 var data=JSON.parse(jsonText);if(!Array.isArray(data)||!data.length)throw new Error("Expected a JSON array of objects.");
 table=String(table||"my_table").trim();if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table))throw new Error("Table name must be a plain identifier (letters, digits, underscore, not starting with a digit) — it is inserted into the SQL unquoted.");var cols=[];data.forEach(function(r){if(!r||typeof r!=="object"||Array.isArray(r))throw new Error("Every row must be a JSON object.");Object.keys(r).forEach(function(k){if(cols.indexOf(k)<0)cols.push(k);});}); // union of columns across ALL rows; missing values become NULL
 return data.map(function(row){return"INSERT INTO "+table+" ("+cols.join(", ")+") VALUES ("+cols.map(function(c){return sqlVal(row[c]);}).join(", ")+");";}).join("\n");
}
TK.register("json-to-sql-insert",function(root){
 var ctl=TK.el('<div class="btn-row"><label class="fld grow"><span>Table name</span><input class="tb" value="users"></label></div>');root.appendChild(ctl);
 TK.textTool(root,{placeholder:'[{"id":1,"name":"Asha"}]',actions:[{label:"Generate INSERT statements",run:function(t){return jsonToSqlInsert(t,ctl.querySelector(".tb").value.trim()||"my_table");}}]});
},jsonToSqlInsert);
function buildSqlInsert(table,columns,rows){return rows.map(function(r){return"INSERT INTO "+table+" ("+columns.join(", ")+") VALUES ("+r.map(function(v){if(v===""||v===null||v===undefined)return"NULL";return sqlVal(String(v));}).join(", ")+");";}).join("\n");} // every value is quoted as text by default, so 007 stays '007' — numbers are never guessed
TK.register("sql-insert-generator",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Table name</span><input class="tb" value="users"></label><label class="fld"><span>Columns (comma separated)</span><input class="cols" value="id, name, city"></label><label class="fld"><span>Rows (one per line, comma separated)</span><textarea class="rows" rows="4">1, Asha, Pune\n2, Ravi, Goa</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Generate INSERTs</button></div><label class="fld"><span>SQL</span><textarea class="out" rows="6" readonly></textarea></label></div>');root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){var cols=wrap.querySelector(".cols").value.split(",").map(function(s){return s.trim();}).filter(Boolean);var rows=wrap.querySelector(".rows").value.split("\n").filter(function(l){return l.trim();}).map(function(l){return l.split(",").map(function(s){return s.trim();});});wrap.querySelector(".out").value=buildSqlInsert(wrap.querySelector(".tb").value.trim()||"my_table",cols,rows);});
},buildSqlInsert);
var FIRSTN=["Asha","Ravi","Meera","Kiran","Divya","Arjun","Nina","Vikram","Sara","Omar"];var LASTN=["Sharma","Patel","Iyer","Khan","Das","Rao","Nair","Gupta","Mehta","Roy"];var CITIES=["Pune","Goa","Delhi","Jaipur","Kochi","Surat","Indore","Mysuru"];
function mockCsv(cols,rows,seed){
 var rnd=seed!=null?mulberry(seed):Math.random;
 function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
 function val(type,i){if(type==="id")return i+1;if(type==="name")return FIRSTN[Math.floor(rnd()*FIRSTN.length)]+" "+LASTN[Math.floor(rnd()*LASTN.length)];if(type==="email")return "user"+(i+1)+"@example.com";if(type==="city")return CITIES[Math.floor(rnd()*CITIES.length)];if(type==="number")return Math.floor(rnd()*1000);if(type==="date"){var d=new Date(2024,Math.floor(rnd()*12),1+Math.floor(rnd()*28));return d.toISOString().slice(0,10);}if(type==="bool")return rnd()>0.5?"true":"false";return "value-"+(i+1);}
 var head=cols.map(function(c){return c.name;}).join(",");
 var lines=[head];for(var i=0;i<rows;i++)lines.push(cols.map(function(c){var v=String(val(c.type,i));return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}).join(","));
 return lines.join("\n");
}
TK.register("mock-csv-generator",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Columns — name:type per line (types: id, name, email, city, number, date, bool, text)</span><textarea class="cols" rows="4">id:id\nname:name\nemail:email\ncity:city</textarea></label><label class="fld"><span>Rows</span><input type="number" class="n" value="10" min="1" max="1000"></label><div class="btn-row"><button type="button" class="btn primary go">Generate CSV</button><button type="button" class="btn ghost dl">Download CSV</button></div><label class="fld"><span>CSV</span><textarea class="out" rows="9" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var cols=wrap.querySelector(".cols").value.split("\n").filter(function(l){return l.trim();}).map(function(l){var p=l.split(":");return{name:(p[0]||"col").trim(),type:(p[1]||"text").trim()};});wrap.querySelector(".out").value=mockCsv(cols,Math.max(1,Math.min(1000,parseInt(wrap.querySelector(".n").value,10)||10)),42);}
 wrap.querySelector(".go").addEventListener("click",go);
 wrap.querySelector(".dl").addEventListener("click",function(){if(wrap.querySelector(".out").value)TK.downloadText(wrap.querySelector(".out").value,"mock-data.csv","text/csv");});
 go();
},mockCsv);
// ---------- HTML formatter + playgrounds ----------
function htmlFormat(t){
 var INLINE={a:1,b:1,i:1,em:1,strong:1,span:1,code:1,small:1,sub:1,sup:1,mark:1,abbr:1,time:1,u:1,s:1};
 var VOID={area:1,base:1,br:1,col:1,embed:1,hr:1,img:1,input:1,link:1,meta:1,param:1,source:1,track:1,wbr:1};
 // Protect <pre>…</pre> blocks verbatim.
 var pres=[];var s=String(t).replace(/<pre[\s\S]*?<\/pre>/gi,function(m){pres.push(m);return "\u0001PRE"+(pres.length-1)+"\u0002";});
 var toks=s.match(/<[^>]+>|[^<]+/g)||[];
 var lines=[],depth=0,cur=null;
 function flush(){if(cur!==null){lines.push("  ".repeat(Math.max(0,depth))+cur);cur=null;}}
 toks.forEach(function(tok){
  if(tok[0]!=="<"){var txt=tok.replace(/\s+/g," ");if(txt.trim()==="")return;if(cur===null)cur=txt.trim();else cur+=txt;return;}
  var m=tok.match(/^<\/?\s*([a-zA-Z0-9-]+)/);var name=m?m[1].toLowerCase():"";var isClose=/^<\//.test(tok);
  if(INLINE[name]){if(cur===null)cur=tok;else cur+=tok;return;}
  if(isClose){flush();depth=Math.max(0,depth-1);cur=tok;flush();return;}
  flush();cur=tok;
  var selfClose=/\/>$/.test(tok)||VOID[name]||/^<!/.test(tok);
  flush();if(!selfClose)depth++;
 });
 flush();
 return lines.join("\n").replace(/\u0001PRE(\d+)\u0002/g,function(mm,n){return pres[Number(n)];});
}
TK.register("html-formatter-tool",function(root){TK.textTool(root,{placeholder:"<div><p>Hello</p></div>",actions:[{label:"Format HTML",run:htmlFormat}]});},htmlFormat);
TK.register("html-css-js-playground",function(root){
 var wrap=TK.el('<div><label class="fld"><span>HTML</span><textarea class="h" rows="4"><h1>Hello</h1><p>Edit me.</p></textarea></label><label class="fld"><span>CSS</span><textarea class="c" rows="3">h1 { color: teal; }</textarea></label><label class="fld"><span>JavaScript</span><textarea class="j" rows="3">console.log("hi");</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Run preview</button></div><iframe class="pv" title="preview" style="width:100%;height:220px;border:1px solid #ccc;background:#fff"></iframe><label class="fld"><span>Console output (from the preview)</span><textarea class="logs" rows="4" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var bridge='<script>var F=function(a){try{return typeof a==="object"?JSON.stringify(a):String(a);}catch(e){return String(a);}};["log","error","warn","info"].forEach(function(k){var o=console[k];console[k]=function(){try{parent.postMessage({tklog:k+": "+Array.prototype.map.call(arguments,F).join(" ")},"*");}catch(e){}if(o)o.apply(console,arguments);};});window.addEventListener("error",function(e){parent.postMessage({tklog:"error: "+e.message},"*");});<\/script>';var doc="<!doctype html><html><head><style>"+wrap.querySelector(".c").value+"</style></head><body>"+wrap.querySelector(".h").value+bridge+"<script>"+wrap.querySelector(".j").value.replace(/<\/script>/gi,"<\\/script>")+"<\/script></body></html>";wrap.querySelector(".pv").srcdoc=doc;}
 wrap.querySelector(".go").addEventListener("click",go);go();
 window.addEventListener("message",function(e){if(e.data&&e.data.tklog){var lg=wrap.querySelector(".logs");if(lg)lg.value+=(lg.value?"\n":"")+e.data.tklog;}});
},function(o){return"<!doctype html><html><head><style>"+(o.css||"")+"</style></head><body>"+(o.html||"")+"<script>"+String(o.js||"").replace(/<\/script>/gi,"<\\/script>")+"<\/script></body></html>";});
function cssPlaygroundCss(o){return"background: "+o.bg+";\ncolor: "+o.color+";\nfont-size: "+o.size+"px;\nborder-radius: "+o.radius+"px;\npadding: "+o.padding+"px;";}
TK.register("css-playground-tool",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Background</span><input type="color" class="bg" value="#0f766e"></label><label class="fld"><span>Text colour</span><input type="color" class="fg" value="#ffffff"></label><label class="fld"><span>Font size</span><input type="range" class="fs" min="12" max="48" value="22"></label><label class="fld"><span>Radius</span><input type="range" class="rd" min="0" max="40" value="12"></label></div><div class="pv" style="text-align:center">Live preview box</div><label class="fld"><span>CSS</span><textarea class="out" rows="6" readonly></textarea></label></div>');root.appendChild(wrap);
 function up(){var o={bg:wrap.querySelector(".bg").value,color:wrap.querySelector(".fg").value,size:wrap.querySelector(".fs").value,radius:wrap.querySelector(".rd").value,padding:20};var css=cssPlaygroundCss(o);wrap.querySelector(".out").value=css;var pv=wrap.querySelector(".pv");pv.style.cssText=css+";text-align:center;";}
 wrap.addEventListener("input",up);up();
},cssPlaygroundCss);
TK.register("javascript-playground-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>JavaScript</span><textarea class="code" rows="7">console.log("Hello from the playground");\nconsole.log(2 + 3);</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Run</button></div><label class="fld"><span>Console output</span><textarea class="out" rows="6" readonly></textarea></label></div>');root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){
  var logs=[];var fmtv=function(a){if(typeof a==="string")return a;try{return JSON.stringify(a);}catch(e){return String(a);}};var fake={};["log","error","warn","info"].forEach(function(k){fake[k]=function(){logs.push((k==="log"?"":k.toUpperCase()+": ")+Array.prototype.map.call(arguments,fmtv).join(" "));};});
  try{var ret=new Function("console",wrap.querySelector(".code").value)(fake);if(ret!==undefined)logs.push("-> "+fmtv(ret));}catch(e){logs.push("⚠ "+e.message);}
  wrap.querySelector(".out").value=logs.join("\n");
 });
},function(code){function fmtv(a){if(typeof a==="string")return a;try{return JSON.stringify(a);}catch(e){return String(a);}}var logs=[];var fake={};["log","error","warn","info"].forEach(function(k){fake[k]=function(){logs.push((k==="log"?"":k.toUpperCase()+": ")+Array.prototype.map.call(arguments,fmtv).join(" "));};});var ret=new Function("console",code)(fake);if(ret!==undefined)logs.push("-> "+fmtv(ret));return logs;});
function regexSplit(text,pattern,flags){var re=new RegExp(pattern,flags||"");return String(text).split(re);}
TK.register("regex-splitter-tool",function(root){
 var ctl=TK.el('<div class="btn-row"><label class="fld grow"><span>Split pattern</span><input class="pat" value="\\s*,\\s*"></label><label class="fld"><span>Flags</span><input class="fl" value="" size="4"></label></div>');root.appendChild(ctl);
 TK.textTool(root,{placeholder:"apple, banana ,cherry",actions:[{label:"Split by regex",run:function(t){var parts=regexSplit(t,ctl.querySelector(".pat").value,ctl.querySelector(".fl").value);return{out:parts.join("\n"),note:parts.length+" part(s)."};}}]});
},regexSplit);
// ---------- JWT signer (HS256, Web Crypto) ----------
function jwtB64urlBytes(buf){var b=new Uint8Array(buf),s="";b.forEach(function(x){s+=String.fromCharCode(x);});return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function jwtHeaderB64(header){return b64urlEncStr(JSON.stringify(header||{alg:"HS256",typ:"JWT"}));}
function jwtSignSyncShape(payload,header){return jwtHeaderB64(header)+"."+b64urlEncStr(JSON.stringify(payload))+".<signature>";}
function jwtSign(payload,secret,header){
 header=header||{alg:"HS256",typ:"JWT"};
 var data=jwtHeaderB64(header)+"."+b64urlEncStr(JSON.stringify(payload));
 var enc=new TextEncoder();
 return crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]).then(function(key){return crypto.subtle.sign("HMAC",key,enc.encode(data));}).then(function(sig){return data+"."+jwtB64urlBytes(sig);});
}
function jwtVerify(token,secret){
 var parts=String(token).trim().split(".");if(parts.length!==3)return Promise.resolve(false);
 var data=parts[0]+"."+parts[1];var enc=new TextEncoder();
 var sigStr=parts[2].replace(/-/g,"+").replace(/_/g,"/");while(sigStr.length%4)sigStr+="=";
 var bin;try{bin=atob(sigStr);}catch(e){return Promise.resolve(false);}
 var sig=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)sig[i]=bin.charCodeAt(i);
 return crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]).then(function(key){return crypto.subtle.verify("HMAC",key,sig,enc.encode(data));}).catch(function(){return false;});
}
var JWT_FNS={b64urlEncode:b64urlEncStr,b64urlDecode:b64urlDecStr,headerB64:jwtHeaderB64,signShape:jwtSignSyncShape,sign:jwtSign,verify:jwtVerify};
TK.register("jwt-signer-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Payload (JSON)</span><textarea class="pl" rows="4">{"sub":"42","name":"Asha"}</textarea></label><label class="fld"><span>Secret</span><input class="sec" value="my-secret"></label><div class="btn-row"><button type="button" class="btn primary sign">Sign (HS256)</button><button type="button" class="btn ghost ver">Verify token below</button></div><label class="fld"><span>Token</span><textarea class="tok" rows="4"></textarea></label><div class="note"></div></div>');root.appendChild(wrap);
 wrap.querySelector(".sign").addEventListener("click",function(){try{var p=JSON.parse(wrap.querySelector(".pl").value);jwtSign(p,wrap.querySelector(".sec").value).then(function(t){wrap.querySelector(".tok").value=t;wrap.querySelector(".note").textContent="Signed with HS256.";}).catch(function(e){wrap.querySelector(".note").textContent="⚠ "+e.message;});}catch(e){wrap.querySelector(".note").textContent="⚠ "+e.message;}});
 wrap.querySelector(".ver").addEventListener("click",function(){jwtVerify(wrap.querySelector(".tok").value,wrap.querySelector(".sec").value).then(function(ok){wrap.querySelector(".note").textContent=ok?"✓ Signature valid.":"✗ Signature invalid.";});});
},JWT_FNS);
// ---------- Networking: subnet splitter, range→CIDR, IPv6, IP converter ----------
function subnetSplit(cidr,n){
 var c=parseCidr(cidr);if(!Number.isInteger(n)||n<1)throw new Error("Number of subnets must be a positive integer.");
 var extra=Math.ceil(Math.log2(n));if(n===1)extra=0;var newBits=c.bits+extra;if(newBits>32)throw new Error("Cannot split that far — prefix would exceed /32.");
 var size=Math.pow(2,32-newBits);var out=[];for(var i=0;i<n;i++)out.push(intToIp((c.net+i*size)>>>0)+"/"+newBits);
 return{subnets:out,prefix:newBits,size:size};
}
TK.register("subnet-splitter-tool",function(root){
 var ctl=TK.el('<div class="btn-row"><label class="fld inline"><span>Subnets wanted</span><input type="number" class="n" value="4" min="1" max="1024"></label></div>');root.appendChild(ctl);
 TK.textTool(root,{placeholder:"192.168.1.0/24",actions:[{label:"Split subnet",run:function(t){var r=subnetSplit(t,parseInt(ctl.querySelector(".n").value,10)||1);return{out:r.subnets.join("\n"),note:"New prefix /"+r.prefix+", "+r.size+" addresses each."};}}]});
},subnetSplit);
function ipRangeToCidr(start,end){
 var s=ipToInt(start),e=ipToInt(end);if(e<s)throw new Error("End IP must be after start IP.");
 var out=[];
 while(s<=e){
  var maxSize=s===0?Math.pow(2,32):(s&-s)>>>0;
  var remaining=e-s+1;while(maxSize>remaining)maxSize/=2;
  var bits=32-Math.log2(maxSize);out.push(intToIp(s)+"/"+bits);
  s=(s+maxSize)>>>0;if(out.length>64)break;
 }
 return out;
}
TK.register("ip-range-to-cidr",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld grow"><span>Start IP</span><input class="a" value="192.168.1.10"></label><label class="fld grow"><span>End IP</span><input class="b" value="192.168.1.20"></label></div><div class="btn-row"><button type="button" class="btn primary go">Convert to CIDRs</button></div><label class="fld"><span>Minimal CIDR list</span><textarea class="out" rows="6" readonly></textarea></label></div>');root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){try{wrap.querySelector(".out").value=ipRangeToCidr(wrap.querySelector(".a").value,wrap.querySelector(".b").value).join("\n");}catch(e){wrap.querySelector(".out").value="⚠ "+e.message;}});
},ipRangeToCidr);
function ipv6Expand(ip){
 var s=String(ip).trim().toLowerCase();if(s.indexOf(":")<0)throw new Error("Not an IPv6 address.");
 var v4m=s.match(/^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/);if(v4m){var o=v4m.slice(2).map(Number);if(o.some(function(x){return x<0||x>255;}))throw new Error("Bad IPv4 part in IPv6 address.");s=v4m[1]+((o[0]<<8|o[1]).toString(16))+":"+((o[2]<<8|o[3]).toString(16));} // ::ffff:192.168.1.1 etc.
 var halves=s.split("::");if(halves.length>2)throw new Error("Only one :: is allowed.");
 var left=halves[0]?halves[0].split(":"):[],right=halves.length===2&&halves[1]?halves[1].split(":"):[];
 if(halves.length===1&&left.length!==8)throw new Error("Without ::, an IPv6 address needs 8 groups.");
 var missing=8-left.length-right.length;if(halves.length===2&&missing<1)throw new Error(":: must stand for at least one group.");
 var groups=left.concat(Array(Math.max(0,missing)).fill("0"),right);
 groups=groups.map(function(g){if(!/^[0-9a-f]{1,4}$/.test(g))throw new Error("Bad group: "+g);return("000"+g).slice(-4);});
 return groups.join(":");
}
function ipv6Compress(ip){
 var full=ipv6Expand(ip);var groups=full.split(":").map(function(g){return g.replace(/^0+(?=.)/,"");});
 var bestStart=-1,bestLen=0,curStart=-1,curLen=0;
 groups.forEach(function(g,i){if(g==="0"){if(curStart<0)curStart=i;curLen++;if(curLen>bestLen){bestLen=curLen;bestStart=curStart;}}else{curStart=-1;curLen=0;}});
 if(bestLen>=2){var before=groups.slice(0,bestStart).join(":"),after=groups.slice(bestStart+bestLen).join(":");return before+"::"+after;}
 return groups.join(":");
}
function ipv6Info(ip){var full;try{full=ipv6Expand(ip);}catch(e){return{valid:false,error:e.message};}var first=parseInt(full.slice(0,4),16);var type="Global unicast";if(full==="0000:0000:0000:0000:0000:0000:0000:0001")type="Loopback";else if(first>=0xfe80&&first<=0xfebf)type="Link-local";else if(first>=0xfc00&&first<=0xfdff)type="Unique local";else if(first>=0xff00)type="Multicast";return{valid:true,expanded:full,compressed:ipv6Compress(ip),type:type};}
TK.register("ipv6-calculator-tool",function(root){
 TK.textTool(root,{placeholder:"2001:db8::1",actions:[
  {label:"Expand",run:function(t){return ipv6Expand(t);}},
  {label:"Compress",run:function(t){return ipv6Compress(t);}},
  {label:"Full info",run:function(t){var r=ipv6Info(t);if(!r.valid)throw new Error(r.error);return JSON.stringify(r,null,2);}}]});
},{expand:ipv6Expand,compress:ipv6Compress,info:ipv6Info});
function ipConvert(ip){var n=ipToInt(ip);return{integer:n,hex:"0x"+n.toString(16).toUpperCase().padStart(8,"0"),binary:String(ip).split(".").map(function(o){return("0000000"+Number(o).toString(2)).slice(-8);}).join("."),fromInteger:function(x){return intToIp(Number(x)>>>0);}};}
function ipFromInt(n){var v=Number(n);if(!Number.isInteger(v)||v<0||v>4294967295)throw new Error("Integer must be between 0 and 4294967295 — negative or larger values are not valid IPv4 addresses (no silent wrap).");return intToIp(v);}
TK.register("ip-address-converter",function(root){
 TK.textTool(root,{placeholder:"192.168.1.1 or 3232235777",actions:[
  {label:"IPv4 → integer / hex / binary",run:function(t){var r=ipConvert(t.trim());return"Integer: "+r.integer+"\nHex: "+r.hex+"\nBinary: "+r.binary;}},
  {label:"Integer → IPv4",run:function(t){return ipFromInt(t.trim());}}]});
},{convert:ipConvert,fromInteger:ipFromInt,toInteger:ipToInt});
// ---------- Code to image / Markdown ----------
TK.register("code-to-image-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Code</span><textarea class="code" rows="7">function hello() {\n  return "world";\n}</textarea></label><div class="btn-row"><label class="fld"><span>Theme</span><select class="th"><option value="dark">Dark</option><option value="light">Light</option><option value="sunset">Sunset</option></select></label><button type="button" class="btn primary go">Render image</button><button type="button" class="btn ghost dl">Download PNG</button></div><canvas class="cv" width="880" height="360" style="max-width:100%;border:1px solid #ccc"></canvas></div>');root.appendChild(wrap);
 var themes={dark:{bg:"#0f172a",fg:"#e2e8f0",bar:"#1e293b"},light:{bg:"#ffffff",fg:"#1e293b",bar:"#e2e8f0"},sunset:{bg:"#3b0764",fg:"#fde68a",bar:"#581c87"}};
 function draw(){var cv=wrap.querySelector(".cv");var codeLines=wrap.querySelector(".code").value.split("\n");cv.height=Math.max(120,70+codeLines.length*22+16);var ctx=null;try{ctx=cv.getContext("2d");}catch(e){}if(!ctx)return;var th=themes[wrap.querySelector(".th").value]||themes.dark;ctx.fillStyle=th.bg;ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle=th.bar;ctx.fillRect(0,0,cv.width,36);ctx.fillStyle=th.fg;if(ctx.font!==undefined)ctx.font="15px monospace";var lines=wrap.querySelector(".code").value.split("\n");lines.forEach(function(l,i){if(ctx.fillText)ctx.fillText(l,20,70+i*22);});}
 wrap.querySelector(".go").addEventListener("click",draw);
 wrap.querySelector(".dl").addEventListener("click",function(){var cv=wrap.querySelector(".cv");try{cv.toBlob(function(b){if(b)TK.download(b,"code.png");});}catch(e){}});
 draw();
},function(code,theme){return{code:code,theme:theme||"dark",lines:String(code).split("\n").length};});
TK.register("markdown-editor-tool",function(root){
 var wrap=TK.el('<div><div style="display:flex;gap:12px;flex-wrap:wrap"><label class="fld" style="flex:1;min-width:240px"><span>Markdown</span><textarea class="md" rows="12"># Hello\n\nSome **bold** text and a list:\n\n- one\n- two</textarea></label><div class="fld" style="flex:1;min-width:240px"><span>Preview</span><div class="pv" style="border:1px solid #ccc;padding:12px;min-height:200px"></div></div></div></div>');root.appendChild(wrap);
 function up(){wrap.querySelector(".pv").innerHTML=mdRender(wrap.querySelector(".md").value);}
 wrap.querySelector(".md").addEventListener("input",up);up();
},mdRender);
TK.register("markdown-preview-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Markdown</span><textarea class="md" rows="8"># Preview\n\nPaste markdown here.</textarea></label><div class="fld"><span>Rendered preview</span><div class="pv" style="border:1px solid #ccc;padding:12px"></div></div></div>');root.appendChild(wrap);
 function up(){wrap.querySelector(".pv").innerHTML=mdRender(wrap.querySelector(".md").value);}
 wrap.querySelector(".md").addEventListener("input",up);up();
},mdRender);
// ---------- AI token counter / prompt cleaner ----------
function estimateTokens(text,model){
 var s=String(text);var chars=s.length;var words=(s.match(/\S+/g)||[]).length;
 // CJK characters and most emoji are roughly one token EACH in real
 // tokenisers — the English chars/4 rule undercounts them 4-6x.
 var cjk=(s.match(/[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/g)||[]).length;
 var emoji=(s.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu)||[]).length;
 var rest=Math.max(0,chars-cjk-emoji);
 var perChar=/llama|mistral/i.test(model||"")?3.8:4;
 var english=Math.max(Math.ceil(rest/perChar),Math.ceil(Math.max(0,words-cjk)*1.33));
 var mid=english+cjk+emoji;
 var low=Math.max(1,Math.round(mid*0.8)),high=Math.round(mid*1.25);
 return{chars:chars,words:words,tokens:Math.round(mid),low:low,high:high,range:low+"–"+high,cjk:cjk,emoji:emoji,model:model||"generic",note:"Estimate range, not an exact count — CJK/emoji counted at ~1 token per character; English at ~4 chars/token. Use the provider tokeniser for billing."};
}
function tokenCost(text,model,inPrice,outPrice){var e=estimateTokens(text,model);return{tokens:e.tokens,inputCostPer1kRuns:Math.round(e.tokens/1000*(inPrice||0)*10000)/10000,note:"Heuristic estimate (~chars/4). Real tokenisers differ by language and content."};}
TK.register("ai-token-counter",function(root){
 var wrap=TK.el('<div><p class="note">Estimate only — roughly 4 characters per token for English text. Real counts vary by model and language; use the provider tokeniser for billing decisions.</p><label class="fld"><span>Text</span><textarea class="txt" rows="7" placeholder="Paste a prompt…"></textarea></label><div class="btn-row"><label class="fld"><span>Model family</span><select class="mf"><option>gpt</option><option>claude</option><option>gemini</option><option>llama</option></select></label><label class="fld"><span>Input price $ / 1M tokens</span><input type="number" class="ip" value="2.50" step="0.01"></label><label class="fld"><span>Output price $ / 1M tokens</span><input type="number" class="op" value="10" step="0.01"></label></div><div class="calc-result res"></div></div>');root.appendChild(wrap);
 function up(){var e=estimateTokens(wrap.querySelector(".txt").value,wrap.querySelector(".mf").value);var ip=parseFloat(wrap.querySelector(".ip").value)||0,op=parseFloat(wrap.querySelector(".op").value)||0;wrap.querySelector(".res").innerHTML="<p><strong>Estimated tokens:</strong> about "+e.tokens+" (range "+e.range+")</p><p>Characters: "+e.chars+" · Words: "+e.words+(e.cjk?" · CJK characters: "+e.cjk:"")+"</p><p>If this were all input: $"+(e.tokens/1000000*ip).toFixed(4)+" · If all output: $"+(e.tokens/1000000*op).toFixed(4)+"</p><p>"+e.note+"</p>";}
 wrap.addEventListener("input",up);up();
},{estimate:estimateTokens,cost:tokenCost});
function cleanPrompt(t){
 var s=String(t).replace(/[\u200B-\u200D\uFEFF\u00AD]/g,"");
 s=s.split("\n").map(function(l){return l.replace(/[ \t]+/g," ").replace(/^\s*\u2022\s*/,"- ").trimEnd();}).join("\n");
 s=s.replace(/\n{3,}/g,"\n\n").trim();
 s=s.replace(/^(please\s+)?(can|could|would)\s+you\s+(please\s+)?/i,"");
 s=s.replace(/^i\s+(want|need)\s+you\s+to\s+/i,"");
 var vars=[],seen={};(s.match(/\{[A-Za-z_][\w]*\}/g)||[]).forEach(function(v){if(!seen[v]){seen[v]=1;vars.push(v);}});
 if(vars.length)s+="\n\nVariables used: "+vars.join(", ");
 return s;
}
TK.register("ai-prompt-cleaner",function(root){TK.textTool(root,{live:true,actions:[{label:"Clean & format prompt",run:cleanPrompt}]});},cleanPrompt);
// ---------- .env validator & diff ----------
function parseEnv(t){
 var entries={},errors=[],order=[];
 String(t).split("\n").forEach(function(raw,idx){
  var line=raw.trim();if(!line||line.indexOf("#")===0)return;
  if(line.indexOf("export ")===0)line=line.slice(7);
  var eq=line.indexOf("=");if(eq<0){errors.push("Line "+(idx+1)+": missing = — \""+raw.trim()+"\"");return;}
  var key=line.slice(0,eq).trim(),val=line.slice(eq+1).trim();
  if(val.length>=2&&((val[0]==='"'&&val[val.length-1]==='"')||(val[0]==="'"&&val[val.length-1]==="'")))val=val.slice(1,-1); // surrounding quotes are syntax, not part of the value
  if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))errors.push("Line "+(idx+1)+": invalid key \""+key+"\"");
  if(key in entries)errors.push("Line "+(idx+1)+": duplicate key \""+key+"\"");
  entries[key]=val;order.push(key);
 });
 return{entries:entries,errors:errors,keys:order,uniqueKeys:Object.keys(entries),duplicateCount:order.length-Object.keys(entries).length};
}
function diffEnv(a,b){var pa=parseEnv(a),pb=parseEnv(b);var added=[],removed=[],changed=[];Object.keys(pb.entries).forEach(function(k){if(!(k in pa.entries))added.push(k);else if(pa.entries[k]!==pb.entries[k])changed.push(k);});Object.keys(pa.entries).forEach(function(k){if(!(k in pb.entries))removed.push(k);});return{added:added,removed:removed,changed:changed,errorsA:pa.errors,errorsB:pb.errors};}
var ENV_FNS={parse:parseEnv,diff:diffEnv,validate:function(t){return parseEnv(t);}};
TK.register("env-validator-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>.env file A</span><textarea class="a" rows="7">API_KEY=abc123\nPORT=3000\nBAD LINE HERE\nPORT=4000</textarea></label><label class="fld"><span>.env file B (optional, for diff)</span><textarea class="b" rows="5"></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Validate</button><button type="button" class="btn ghost df">Diff A vs B</button></div><div class="calc-result res"></div></div>');root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){var r=parseEnv(wrap.querySelector(".a").value);wrap.querySelector(".res").innerHTML="<p>"+r.keys.length+" key(s) parsed.</p>"+(r.errors.length?"<p class='err'>"+r.errors.map(esc).join("<br>")+"</p>":"<p>✓ No problems found.</p>");});
 wrap.querySelector(".df").addEventListener("click",function(){var r=diffEnv(wrap.querySelector(".a").value,wrap.querySelector(".b").value);wrap.querySelector(".res").innerHTML="<p>Added in B: "+esc(r.added.join(", ")||"none")+"</p><p>Removed in B: "+esc(r.removed.join(", ")||"none")+"</p><p>Changed: "+esc(r.changed.join(", ")||"none")+"</p>";});
},ENV_FNS);
// ---------- Robots / JSON-LD / Meta ----------
var CRAWLERS=[["Googlebot","Search"],["Bingbot","Search"],["DuckDuckBot","Search"],["GPTBot","AI"],["ClaudeBot","AI"],["PerplexityBot","AI"],["Google-Extended","AI"],["CCBot","AI"],["Bytespider","AI"],["FacebookBot","Social"]];
function buildRobots(allowed,disallowPaths,sitemapUrl){
 var lines=["# Generated by ToolKaro","","User-agent: *","Allow: /"];
 (disallowPaths||[]).forEach(function(p){if(p)lines.push("Disallow: "+p);});
 CRAWLERS.forEach(function(c){if(!allowed[c[0]]){lines.push("","User-agent: "+c[0],"Disallow: /");}});
 if(sitemapUrl)lines.push("","Sitemap: "+sitemapUrl);
 return lines.join("\n")+"\n";
}
TK.register("robots-txt-generator",function(root){
 var wrap=TK.el('<div><p class="note">Tick the crawlers you want to ALLOW. Unticked crawlers get a Disallow rule. This is a starting template — review before deploying.</p><div class="btn-row">'+CRAWLERS.map(function(c){return'<label class="chk"><input type="checkbox" class="cb" value="'+c[0]+'" checked> '+c[0]+" ("+c[1]+")</label>";}).join("")+'</div><label class="fld"><span>Extra Disallow paths (one per line)</span><textarea class="dp" rows="2">/admin/</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Generate robots.txt</button></div><label class="fld"><span>robots.txt</span><textarea class="out" rows="10" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var allowed={};wrap.querySelectorAll(".cb").forEach(function(cb){allowed[cb.value]=cb.checked;});wrap.querySelector(".out").value=buildRobots(allowed,wrap.querySelector(".dp").value.split("\n").map(function(s){return s.trim();}).filter(Boolean));}
 wrap.querySelector(".go").addEventListener("click",go);go();
},buildRobots);
function buildJsonLd(type,fields){
 var base={"@context":"https://schema.org","@type":type};
 Object.keys(fields||{}).forEach(function(k){if(fields[k]!==""&&fields[k]!=null)base[k]=fields[k];});
 if(type==="FAQPage"&&fields&&(fields.q||Array.isArray(fields.questions))){var qs=Array.isArray(fields.questions)?fields.questions:[{q:fields.q,a:fields.a||""}];base.mainEntity=qs.map(function(x){return{"@type":"Question",name:x.q,acceptedAnswer:{"@type":"Answer",text:x.a||""}};});delete base.q;delete base.a;delete base.questions;}
 if(type==="Article"){if(fields.url)base.mainEntityOfPage={"@type":"WebPage","@id":fields.url};}
 return base;
}
TK.register("jsonld-generator",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Type</span><select class="ty"><option>Article</option><option>Product</option><option>FAQPage</option><option>Organization</option></select></label><label class="fld grow"><span>Name / headline</span><input class="nm" value="Example title"></label></div><label class="fld"><span>URL</span><input class="url" value="https://example.com/page"></label><label class="fld"><span>Description</span><input class="ds" value="A short description."></label><div class="btn-row"><button type="button" class="btn primary go">Generate JSON-LD</button></div><label class="fld"><span>JSON-LD</span><textarea class="out" rows="10" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var ty=wrap.querySelector(".ty").value;var f=ty==="Article"?{headline:wrap.querySelector(".nm").value,url:wrap.querySelector(".url").value,description:wrap.querySelector(".ds").value}:ty==="Product"?{name:wrap.querySelector(".nm").value,url:wrap.querySelector(".url").value,description:wrap.querySelector(".ds").value}:ty==="FAQPage"?{q:wrap.querySelector(".nm").value,a:wrap.querySelector(".ds").value}:{name:wrap.querySelector(".nm").value,url:wrap.querySelector(".url").value,description:wrap.querySelector(".ds").value};wrap.querySelector(".out").value='<script type="application/ld+json">\n'+JSON.stringify(buildJsonLd(ty,f),null,2)+"\n<\/script>";}
 wrap.querySelector(".go").addEventListener("click",go);go();
},buildJsonLd);
function buildMetaTags(f){
 return["<title>"+esc(f.title||"")+"</title>",'<meta name="description" content="'+esc(f.description||"")+'">','<meta property="og:title" content="'+esc(f.title||"")+'">','<meta property="og:description" content="'+esc(f.description||"")+'">','<meta property="og:type" content="website">','<meta property="og:url" content="'+esc(f.url||"")+'">'].concat(f.image?['<meta property="og:image" content="'+esc(f.image)+'">']:[]).concat(['<meta name="twitter:card" content="summary_large_image">']).join("\n");
}
TK.register("meta-tag-previewer",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Title</span><input class="ti" value="Example Page Title"></label><label class="fld"><span>Description</span><textarea class="de" rows="2">A clear one-line description of the page for search results and social shares.</textarea></label><label class="fld"><span>URL</span><input class="ur" value="https://example.com/page"></label><label class="fld"><span>Image URL</span><input class="im" value="https://example.com/cover.jpg"></label><div class="btn-row"><button type="button" class="btn primary go">Generate meta tags</button></div><div class="fld"><span>SERP preview</span><div class="serp" style="border:1px solid #ccc;padding:12px"></div></div><div class="fld"><span>Social / OG preview</span><div class="ogp" style="border:1px solid #ccc;padding:12px"></div></div><label class="fld"><span>Meta tags</span><textarea class="out" rows="9" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var f={title:wrap.querySelector(".ti").value,description:wrap.querySelector(".de").value,url:wrap.querySelector(".ur").value,image:wrap.querySelector(".im").value};wrap.querySelector(".out").value=buildMetaTags(f);wrap.querySelector(".serp").innerHTML="<div style='color:#1a0dab;font-size:18px'>"+esc(f.title)+"</div><div style='color:#006621;font-size:13px'>"+esc(f.url)+"</div><div>"+esc(f.description)+"</div>";wrap.querySelector(".ogp").innerHTML="<strong>"+esc(f.title)+"</strong><p>"+esc(f.description)+"</p><small>"+esc(f.url)+"</small>";}
 wrap.querySelector(".go").addEventListener("click",go);go();
},buildMetaTags);
// ---------- SVG→JSX / Tailwind scale / Contrast matrix ----------
function svgToJsx(svg,name){
 var s=String(svg).trim();
 s=s.replace(/([a-z]+)-([a-z])/g,function(m,a,b){return a+b.toUpperCase();}).replace(/xlink:href/g,"xlinkHref").replace(/\sclass=/g," className=").replace(/\sfor=/g," htmlFor=").replace(/<!--[\s\S]*?-->/g,"");
 s=s.replace(/\sstyle="([^"]*)"/g,function(m,st){var props=st.split(";").map(function(x){return x.trim();}).filter(Boolean).map(function(pair){var i=pair.indexOf(":");if(i<0)return null;var k=pair.slice(0,i).trim().replace(/-([a-z])/g,function(mm,c){return c.toUpperCase();});var v=pair.slice(i+1).trim().replace(/"/g,"'");return k+": \""+v+"\"";}).filter(Boolean);return " style={{"+props.join(", ")+"}}";}); // React rejects style strings — emit an object
 return"export default function "+(name||"Icon")+"() {\n  return (\n    "+s.replace(/\n/g,"\n    ")+"\n  );\n}";
}
TK.register("svg-to-jsx-converter",function(root){TK.textTool(root,{placeholder:'<svg viewBox="0 0 24 24"><path stroke-width="2" d="M0 0"/></svg>',actions:[{label:"Convert to React component",run:function(t){return svgToJsx(t,"Icon");}}]});},svgToJsx);
function tailwindScale(hex){
 var c=hexToRgb(hex);var hsl=rgbToHsl(c.r,c.g,c.b);
 var steps={50:97,100:94,200:88,300:80,400:68,500:null,600:42,700:34,800:27,900:21,950:13};
 var baseHex=rgbToHex(c.r,c.g,c.b);
 var out={};Object.keys(steps).forEach(function(k){
   if(k==="500"){out[k]=baseHex;return;} // the 500 step IS the base colour, by construction
   // Saturation scales with the base's own chroma — never a floor — so a
   // zero-chroma base (greys, white, black) yields a zero-chroma scale.
   var rgb=hslToRgb(hsl.h,Math.min(96,hsl.s*0.92),steps[k]);out[k]=rgbToHex(rgb.r,rgb.g,rgb.b);});
 out.base=baseHex;return out;
}
function tailwindScaleCss(hex){var s=tailwindScale(hex);var vars=Object.keys(s).filter(function(k){return k!=="base";}).map(function(k){return"  --color-brand-"+k+": "+s[k]+";";}).join("\n");var cfg="brand: {\n"+Object.keys(s).filter(function(k){return k!=="base";}).map(function(k){return"  "+k+": '"+s[k]+"',";}).join("\n")+"\n}";return":root {\n"+vars+"\n}\n\n/* tailwind.config */\n"+cfg;}
TK.register("tailwind-color-scale",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Base colour</span><input type="color" class="c" value="#0ea5e9"></label><button type="button" class="btn primary go">Generate scale</button></div><div class="swatches" style="display:flex;gap:4px;flex-wrap:wrap"></div><label class="fld"><span>CSS variables + Tailwind config</span><textarea class="out" rows="12" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var hex=wrap.querySelector(".c").value;var s=tailwindScale(hex);wrap.querySelector(".out").value=tailwindScaleCss(hex);wrap.querySelector(".swatches").innerHTML=Object.keys(s).filter(function(k){return k!=="base";}).map(function(k){return'<div style="background:'+s[k]+';width:52px;height:52px;border-radius:8px" title="'+k+" "+s[k]+'"></div>';}).join("");}
 wrap.querySelector(".go").addEventListener("click",go);go();
},{scale:tailwindScale,css:tailwindScaleCss});
function contrastMatrix(colors){return colors.map(function(a){return colors.map(function(b){var r=contrastRatio(a,b);return{pair:a+" / "+b,ratio:r,aa:r>=4.5,aaa:r>=7};});});}
TK.register("wcag-contrast-matrix",function(root){
 var wrap=TK.el('<div><label class="fld"><span>Colours (hex, one per line or comma separated)</span><textarea class="cols" rows="4">#000000, #FFFFFF, #0EA5E9, #F59E0B</textarea></label><div class="btn-row"><button type="button" class="btn primary go">Build matrix</button></div><div class="tbl"></div><label class="fld"><span>Matrix (text)</span><textarea class="out" rows="8" readonly></textarea></label></div>');root.appendChild(wrap);
 function go(){var colors=wrap.querySelector(".cols").value.split(/[\n,]+/).map(function(s){return s.trim();}).filter(function(s){return /^#?[0-9a-fA-F]{6}$/.test(s);}).map(function(s){return s[0]==="#"?s:"#"+s;});var m=contrastMatrix(colors);var head="<tr><th></th>"+colors.map(function(c){return"<th>"+esc(c)+"</th>";}).join("")+"</tr>";var body=m.map(function(row,i){return"<tr><th>"+esc(colors[i])+"</th>"+row.map(function(cell){return"<td>"+cell.ratio+(cell.aaa?" AAA":cell.aa?" AA":" ✗")+"</td>";}).join("")+"</tr>";}).join("");wrap.querySelector(".tbl").innerHTML='<table class="ref-table">'+head+body+"</table>";wrap.querySelector(".out").value=m.map(function(row,i){return colors[i]+": "+row.map(function(c){return c.ratio;}).join(" | ");}).join("\n");}
 wrap.querySelector(".go").addEventListener("click",go);go();
},{matrix:contrastMatrix,ratio:contrastRatio});
function mdTable(rows,cols,header){
 header=header||cols;var w=[];for(var c=0;c<cols;c++)w.push("Column "+(c+1));
 var useHead=Array.isArray(header)&&header.length===cols?header:w;
 var lines=["| "+useHead.join(" | ")+" |","| "+useHead.map(function(){return"---";}).join(" | ")+" |"];
 for(var r=0;r<rows;r++){var cells=[];for(var cc=0;cc<cols;cc++)cells.push("");lines.push("| "+cells.join(" | ")+" |");}
 return lines.join("\n");
}
function mdTableFromGrid(grid){if(!grid.length)return"";function cell(v){return String(v==null?"":v).replace(/\|/g,"\\|").replace(/\n/g," ");}var lines=["| "+grid[0].map(cell).join(" | ")+" |","| "+grid[0].map(function(){return"---";}).join(" | ")+" |"];for(var r=1;r<grid.length;r++)lines.push("| "+grid[r].map(cell).join(" | ")+" |");return lines.join("\n");}
TK.register("markdown-table-generator",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Rows (incl. header)</span><input type="number" class="r" value="3" min="2" max="30"></label><label class="fld"><span>Columns</span><input type="number" class="c" value="3" min="1" max="10"></label><button type="button" class="btn primary go">Generate blank table</button></div><label class="fld"><span>Or edit cells (comma separated, one row per line)</span><textarea class="grid" rows="4">Name, City, Score\nAsha, Pune, 91\nRavi, Goa, 87</textarea></label><div class="btn-row"><button type="button" class="btn ghost from">Build from cells</button></div><label class="fld"><span>Markdown table</span><textarea class="out" rows="8" readonly></textarea></label></div>');root.appendChild(wrap);
 wrap.querySelector(".go").addEventListener("click",function(){wrap.querySelector(".out").value=mdTable(parseInt(wrap.querySelector(".r").value,10)-1,parseInt(wrap.querySelector(".c").value,10));});
 wrap.querySelector(".from").addEventListener("click",function(){var g=wrap.querySelector(".grid").value.split("\n").filter(function(l){return l.trim();}).map(function(l){return l.split(",").map(function(s){return s.trim();});});wrap.querySelector(".out").value=mdTableFromGrid(g);});
 wrap.querySelector(".from").click();
},{blank:mdTable,fromGrid:mdTableFromGrid});
// ---------- GraphQL formatter ----------
function gqlTokens(s){
 var toks=[],i=0;
 while(i<s.length){var c=s[i];
  if(/\s/.test(c)||c===","){i++;continue;}
  if(c==="#"){while(i<s.length&&s[i]!=="\n")i++;continue;}
  if(c==='"'){if(s.substr(i,3)==='"""'){var e3=s.indexOf('"""',i+3);var v3=s.slice(i,e3<0?s.length:e3+3);toks.push({t:"str",v:v3});i+=v3.length;}else{var e=i+1;while(e<s.length&&s[e]!=='"'){if(s[e]==="\\")e++;e++;}toks.push({t:"str",v:s.slice(i,e+1)});i=e+1;}continue;}
  if("{}()[]:=@$!|&".indexOf(c)>=0){toks.push({t:"punct",v:c});i++;continue;}
  if(s.substr(i,3)==="..."){toks.push({t:"punct",v:"..."});i+=3;continue;}
  var m=s.substr(i).match(/^[A-Za-z_][\w]*/)||s.substr(i).match(/^-?\d+(\.\d+)?([eE][+-]?\d+)?/);
  if(m){toks.push({t:"name",v:m[0]});i+=m[0].length;continue;}
  i++;
 }
 return toks;
}
function gqlFormat(src){
 var toks=gqlTokens(src);var out=[],depth=0,line="",paren=0,prevValue=false;
 function flush(){if(line.trim()){out.push("  ".repeat(depth)+line.trim());line="";}}
 toks.forEach(function(tok){
  // A name that follows a completed field (outside any argument list)
  // starts a new field — one field per line.
  if(tok.t==="name"&&paren===0&&prevValue&&depth>0)flush();
  if(tok.v==="{"){line+=" {";flush();depth++;}
  else if(tok.v==="}"){flush();depth=Math.max(0,depth-1);line="}";flush();}
  else if(tok.v==="("){line+="(";paren++;}
  else if(tok.v===")"){line+=")";paren--;}
  else if(tok.v==="[")line+="[";
  else if(tok.v==="]")line+="]";
  else{
   var prev=line.slice(-1);
   if(line&&prev!=="("&&prev!=="["&&prev!=="."&&tok.v!==":"&&tok.v!=="="&&tok.v!=="@"&&tok.v!=="!")line+=" ";
   line+=tok.v;
  }
  prevValue=(tok.t==="name"||tok.t==="str"||tok.v===")"||tok.v==="]");
 });
 flush();return out.join("\n");
}
function gqlMinify(src){return gqlTokens(src).map(function(t){return t.v;}).join(" ").replace(/\s*([{}()\[\]:=!$@|&])\s*/g,"$1").replace(/\.\.\. /g,"...").trim();}
TK.register("graphql-formatter",function(root){TK.textTool(root,{placeholder:"query { user(id: 1) { id name } }",actions:[{label:"Format GraphQL",run:gqlFormat},{label:"Minify GraphQL",run:gqlMinify}]});},{format:gqlFormat,minify:gqlMinify});
// ---------- HAR analyzer ----------
function harAnalyze(text){
 var har=typeof text==="string"?JSON.parse(text):text;
 var entries=(har.log&&har.log.entries)||[];if(!Array.isArray(entries))throw new Error("No log.entries array found in this HAR file.");
 var totalSize=0,totalTime=0,status={},domains={};
 var mapped=entries.map(function(e){
  var size=((e.response&&e.response.content&&e.response.content.size)||0)+((e.response&&e.response.headersSize)||0);
  totalSize+=Math.max(0,size);totalTime+=(e.time||0);
  var st=e.response?e.response.status:0;status[st]=(status[st]||0)+1;
  var host="";try{host=new URL(e.request.url).hostname;}catch(err){host="(unknown)";}
  domains[host]=(domains[host]||0)+1;
  return{url:e.request?e.request.url:"",method:e.request?e.request.method:"",status:st,time:e.time||0,size:Math.max(0,size),domain:host};
 });
 mapped.sort(function(a,b){return b.time-a.time;});
 return{count:entries.length,totalSize:totalSize,totalTime:Math.round(totalTime),statusCounts:status,domainCounts:domains,slowest:mapped.slice(0,10),entries:mapped};
}
TK.register("har-analyzer-tool",function(root){
 var wrap=TK.el('<div><label class="fld"><span>HAR JSON (paste, or use the file picker)</span><textarea class="txt" rows="7" placeholder=\'{"log":{"entries":[…]}}\'></textarea></label><div class="btn-row"><button type="button" class="btn primary go">Analyse HAR</button></div><div class="calc-result res"></div></div>');root.appendChild(wrap);
 var dz=TK.dropzone({accept:".har,application/json",label:"Drop a .har file here",onFiles:function(files){var r=new FileReader();r.onload=function(){wrap.querySelector(".txt").value=String(r.result);};r.readAsText(files[0]);}});root.insertBefore(dz,wrap);
 wrap.querySelector(".go").addEventListener("click",function(){try{var r=harAnalyze(wrap.querySelector(".txt").value);var doms=Object.keys(r.domainCounts).map(function(d){return"<tr><td>"+esc(d)+"</td><td>"+r.domainCounts[d]+"</td></tr>";}).join("");wrap.querySelector(".res").innerHTML="<p><strong>Requests:</strong> "+r.count+" · <strong>Total size:</strong> "+TK.fmtBytes(r.totalSize)+" · <strong>Sum of request times:</strong> "+r.totalTime+" ms (parallel requests overlap, so this is not wall-clock time)</p><p><strong>Status counts:</strong> "+esc(JSON.stringify(r.statusCounts))+"</p><p><strong>Slowest:</strong></p><p>"+r.slowest.slice(0,5).map(function(e){return esc(e.method+" "+e.url+" — "+Math.round(e.time)+" ms");}).join("<br>")+'</p><table class="ref-table"><thead><tr><th>Domain</th><th>Requests</th></tr></thead><tbody>'+doms+"</tbody></table>";}catch(e){wrap.querySelector(".res").innerHTML='<p class="err">⚠ '+esc(e.message)+"</p>";}});
},harAnalyze);
// ---------- CSS grid generator ----------
function cssGridCss(o){if(o.mode==="auto-fit")return"display: grid;\ngrid-template-columns: repeat(auto-fit, minmax("+(o.min||160)+"px, 1fr));\ngap: "+o.gap+"px;";if(o.mode==="minmax")return"display: grid;\ngrid-template-columns: repeat("+o.cols+", minmax("+(o.min||120)+"px, 1fr));\ngrid-template-rows: repeat("+o.rows+", 1fr);\ngap: "+o.gap+"px;";return"display: grid;\ngrid-template-columns: repeat("+o.cols+", 1fr);\ngrid-template-rows: repeat("+o.rows+", 1fr);\ngap: "+o.gap+"px;";}
TK.register("css-grid-generator",function(root){
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Columns</span><input type="number" class="c" value="3" min="1" max="12"></label><label class="fld"><span>Rows</span><input type="number" class="r" value="2" min="1" max="12"></label><label class="fld"><span>Gap (px)</span><input type="number" class="g" value="12" min="0" max="64"></label></div><div class="pv" style="min-height:140px"></div><label class="fld"><span>CSS</span><textarea class="out" rows="6" readonly></textarea></label></div>');root.appendChild(wrap);
 function up(){var o={cols:parseInt(wrap.querySelector(".c").value,10)||1,rows:parseInt(wrap.querySelector(".r").value,10)||1,gap:parseInt(wrap.querySelector(".g").value,10)||0};wrap.querySelector(".out").value=".grid {\n  "+cssGridCss(o).replace(/\n/g,"\n  ")+"\n}";var pv=wrap.querySelector(".pv");pv.style.cssText=cssGridCss(o);pv.innerHTML="";for(var i=0;i<o.cols*o.rows;i++){var d=document.createElement("div");d.textContent=i+1;d.style.cssText="background:#0ea5e9;color:#fff;text-align:center;padding:14px;border-radius:6px";pv.appendChild(d);}}
 wrap.addEventListener("input",up);up();
},cssGridCss);
// ---------- TOML <-> JSON (common subset) ----------
function tomlParseValue(v){
 v=v.trim();
 if(/^".*"$/.test(v)||/^'.*'$/.test(v))return v.slice(1,-1);
 if(v==="true")return true;if(v==="false")return false;
 if(/^-?\d+$/.test(v))return parseInt(v,10);
 if(/^-?\d+\.\d+([eE][+-]?\d+)?$/.test(v))return parseFloat(v);
 if(/^\d{4}-\d{2}-\d{2}/.test(v))return v;
 if(v[0]==="["&&v[v.length-1]==="]"){var inner=v.slice(1,-1).trim();if(!inner)return[];return inner.split(",").map(function(x){return tomlParseValue(x);});}
 return v;
}
function tomlParse(t){
 var root={},current=root;
 String(t).split("\n").forEach(function(raw){
  var line=raw.trim();if(!line||line.indexOf("#")===0)return;
  var sm=line.match(/^\[([^\]]+)\]$/);if(sm){var parts=sm[1].split(".").map(function(s){return s.trim();});current=root;parts.forEach(function(p){if(!current[p]||typeof current[p]!=="object")current[p]={};current=current[p];});return;}
  var eq=line.indexOf("=");if(eq<0)throw new Error("Bad TOML line (expected key = value): "+line);
  current[line.slice(0,eq).trim()]=tomlParseValue(line.slice(eq+1));
 });
 return root;
}
function tomlValue(v){
 if(typeof v==="string")return /^\d{4}-\d{2}-\d{2}/.test(v)?v:JSON.stringify(v);
 if(typeof v==="number"||typeof v==="boolean")return String(v);
 if(Array.isArray(v))return"["+v.map(tomlValue).join(", ")+"]";
 return JSON.stringify(String(v));
}
function tomlStringify(obj,prefix,lines){
 prefix=prefix||"";lines=lines||[];
 var scalars=[],tables=[];
 Object.keys(obj).forEach(function(k){var v=obj[k];if(v&&typeof v==="object"&&!Array.isArray(v))tables.push(k);else scalars.push(k);});
 scalars.forEach(function(k){lines.push(k+" = "+tomlValue(obj[k]));});
 tables.forEach(function(k){lines.push("","["+(prefix?prefix+".":"")+k+"]");tomlStringify(obj[k],(prefix?prefix+".":"")+k,lines);});
 return lines.join("\n");
}
var TOML_FNS={parse:tomlParse,stringify:function(o){return tomlStringify(o);},toJson:function(t){return JSON.stringify(tomlParse(t),null,2);},fromJson:function(t){return tomlStringify(JSON.parse(t));}};
TK.register("toml-json-converter",function(root){
 var p=TK.el('<p class="note">Common subset both ways: key = value pairs, strings, numbers, booleans, dates kept as text, [sections] and simple arrays. Multiline strings and inline tables are not converted.</p>');root.appendChild(p);
 TK.textTool(root,{placeholder:'title = "Demo"\n\n[server]\nport = 8080',actions:[{label:"TOML → JSON",run:TOML_FNS.toJson},{label:"JSON → TOML",run:TOML_FNS.fromJson}]});
},TOML_FNS);
// ---------- Bandwidth calculator ----------
function bandwidthCalc(o){
 var perImageOriginal=o.originalKB||0,perImageModern=o.modernKB||0;
 var images=o.imagesPerPage||0,views=o.pageviews||0;
 var origTotal=perImageOriginal*images*views,modTotal=perImageModern*images*views;
 return{originalKB:origTotal,modernKB:modTotal,savedKB:origTotal-modTotal,savedPct:origTotal?Math.round((origTotal-modTotal)/origTotal*1000)/10:0,originalGB:Math.round(origTotal/1048576*100)/100,modernGB:Math.round(modTotal/1048576*100)/100,savedGB:Math.round((origTotal-modTotal)/1048576*100)/100};
}
TK.register("webp-avif-bandwidth-calculator",function(root){
 TK.calcTool(root,[
  {id:"originalKB",label:"Average original image size (KB — JPEG/PNG)",def:250},
  {id:"modernKB",label:"Average WebP/AVIF size for the same image (KB)",def:90},
  {id:"imagesPerPage",label:"Images per page",def:12},
  {id:"pageviews",label:"Pageviews per month",def:100000}
 ],function(v){var r=bandwidthCalc(v);return"<p><strong>Monthly bandwidth now:</strong> "+r.originalGB+" GB</p><p><strong>With WebP/AVIF:</strong> "+r.modernGB+" GB</p><p><strong>Saved:</strong> "+r.savedGB+" GB ("+r.savedPct+"%)</p>";});
},bandwidthCalc);
// ---------- Visual cron builder ----------
var DOW_NAMES=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
var MON_NAMES=["","January","February","March","April","May","June","July","August","September","October","November","December"];
function cronBuild(o){
 function f(v){return v===""||v==null?"*":String(v);}
 var expr=[f(o.minute),f(o.hour),f(o.dom),f(o.month),f(o.dow)].join(" ");
 var parts=[];
 function fld(v,unit,single){if(v===""||v==null)return "every "+unit;if(String(v).indexOf("/")>0)return "every "+String(v).split("/")[1]+" "+unit+"s ("+v+")";if(String(v).indexOf("-")>0)return unit+"s "+v;if(String(v).indexOf(",")>=0)return unit+"s "+v;return single+" "+v;}
 parts.push(fld(o.minute,"minute","at minute"));
 parts.push(fld(o.hour,"hour","at hour"));
 if(o.dom!==""&&o.dom!=null)parts.push("on day "+o.dom+" of the month");
 if(o.month!==""&&o.month!=null)parts.push("in "+(MON_NAMES[Number(o.month)]||o.month));
 if(o.dow!==""&&o.dow!=null)parts.push("on "+(DOW_NAMES[Number(o.dow)]||o.dow));
 return{expr:expr,summary:"Runs "+parts.join(", ")+"."};
}
TK.register("visual-cron-builder",function(root){
 function opts(list,anyLabel){return'<option value="">'+anyLabel+"</option>"+list.map(function(x){return'<option value="'+x[0]+'">'+x[1]+"</option>";}).join("");}
 var mins=[],hours=[],doms=[],mons=[],dows=[];
 for(var i=0;i<60;i++)mins.push([i,String(i)]);for(var h=0;h<24;h++)hours.push([h,String(h)]);for(var d=1;d<=31;d++)doms.push([d,String(d)]);for(var mo=1;mo<=12;mo++)mons.push([mo,MON_NAMES[mo]]);for(var dw=0;dw<7;dw++)dows.push([dw,DOW_NAMES[dw]]);
 var wrap=TK.el('<div><div class="btn-row"><label class="fld"><span>Minute</span><select class="mi">'+opts(mins,"Every minute")+'</select></label><label class="fld"><span>Hour</span><select class="ho">'+opts(hours,"Every hour")+'</select></label><label class="fld"><span>Day of month</span><select class="dm">'+opts(doms,"Every day")+'</select></label><label class="fld"><span>Month</span><select class="mo">'+opts(mons,"Every month")+'</select></label><label class="fld"><span>Day of week</span><select class="dw">'+opts(dows,"Every weekday")+'</select></label></div><label class="fld"><span>Cron expression</span><input class="out" readonly></label><div class="note"></div></div>');root.appendChild(wrap);
 function up(){var r=cronBuild({minute:wrap.querySelector(".mi").value,hour:wrap.querySelector(".ho").value,dom:wrap.querySelector(".dm").value,month:wrap.querySelector(".mo").value,dow:wrap.querySelector(".dw").value});wrap.querySelector(".out").value=r.expr;wrap.querySelector(".note").textContent=r.summary;}
 wrap.addEventListener("change",up);up();
},cronBuild);
// ---------- Text to speech reader ----------
TK.register("text-to-speech-reader",function(root){
 var supported=false;try{supported=typeof window!=="undefined"&&"speechSynthesis" in window&&typeof SpeechSynthesisUtterance!=="undefined";}catch(e){}
 var wrap=TK.el('<div>'+(supported?"":'<p class="note">Speech synthesis is not available in this browser/context, so playback is disabled here.</p>')+'<label class="fld"><span>Text to read aloud</span><textarea class="txt" rows="6">Paste or type the text you want read aloud.</textarea></label><div class="btn-row"><label class="fld"><span>Rate</span><input type="range" class="rate" min="0.5" max="2" step="0.1" value="1"></label><label class="fld"><span>Pitch</span><input type="range" class="pitch" min="0" max="2" step="0.1" value="1"></label><label class="fld grow"><span>Voice</span><select class="voice"></select></label></div><div class="btn-row"><button type="button" class="btn primary speak">Speak</button><button type="button" class="btn ghost stop">Stop</button></div></div>');root.appendChild(wrap);
 var sel=wrap.querySelector(".voice");
 function loadVoices(){if(!supported)return;try{var vs=window.speechSynthesis.getVoices()||[];sel.innerHTML=vs.map(function(v,i){return'<option value="'+i+'">'+esc(v.name)+"</option>";}).join("")||'<option value="">Default voice</option>';}catch(e){}}
 loadVoices();if(supported&&window.speechSynthesis&&window.speechSynthesis.onvoiceschanged!==undefined){try{window.speechSynthesis.onvoiceschanged=loadVoices;}catch(e){}}
 wrap.querySelector(".speak").addEventListener("click",function(){if(!supported)return;try{var u=new SpeechSynthesisUtterance(wrap.querySelector(".txt").value);u.rate=parseFloat(wrap.querySelector(".rate").value);u.pitch=parseFloat(wrap.querySelector(".pitch").value);var vs=window.speechSynthesis.getVoices()||[];var idx=parseInt(sel.value,10);if(vs[idx])u.voice=vs[idx];window.speechSynthesis.cancel();window.speechSynthesis.speak(u);}catch(e){}});
 wrap.querySelector(".stop").addEventListener("click",function(){if(!supported)return;try{window.speechSynthesis.cancel();}catch(e){}});
},function(text){return{text:text,chars:String(text||"").length};});
})();
