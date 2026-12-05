import { INDUSTRIAL_6, SERVO_5, DEG, RAD } from "../src/robot/specs.js";
import * as K from "../src/robot/kinematics.js";
const f=(v)=>v.map(x=>(+x).toFixed(3)).join(", ");
for (const s of [INDUSTRIAL_6, SERVO_5]) {
  for (const name of ["homeDeg","readyDeg"]) {
    const q=s[name].map(d=>d*RAD); const fk=K.forward(s,q);
    console.log(s.id,name,"tool p",f(fk.tool.p),"z axis",f(K.col(fk.tool.R,2)),"manip",K.manipulability(s,q).toExponential(2));
    console.log("  frames", fk.frames.map(F=>"("+f(F.p)+")").join(" "));
    console.log("  gravity Nm", f(K.gravityTorque(s,fk,0)), "with payload max", f(K.gravityTorque(s,fk,s.payloadMax)));
  }
  // IK round trip from random reachable poses
  let ok=0, fail=0, maxErr=0; let r=1;
  const rnd=()=>((r=(r*16807)%2147483647)/2147483647);
  for(let t=0;t<200;t++){
    const q=s.joints.map(j=>j.min+(j.max-j.min)*rnd());
    const target=K.forward(s,q).tool;
    const sol=K.ik(s,target,s.homeDeg.map(d=>d*RAD));
    if(sol&&sol.ok){ok++; maxErr=Math.max(maxErr,sol.posErr);} else fail++;
  }
  console.log(s.id,"IK random round trip ok",ok,"fail",fail,"max pos err mm",(maxErr*1000).toFixed(2));
  const ready=s.readyDeg.map(d=>d*RAD); const tgt=K.forward(s,ready).tool;
  const all=K.ikAll(s,tgt,ready);
  console.log(s.id,"solutions for ready pose:",all.length, all.map(a=>"["+a.q.map(v=>(v*DEG).toFixed(0)).join(",")+"]").join(" "));
}
