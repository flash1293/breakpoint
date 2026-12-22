(()=>{var lu=0,hc=1,cu=2;var is=1,hu=2,Xs=3,Bn=0,ti=1,$e=2,ns=0,zn=1,me=2,uc=3,dc=4,uu=5;var ss=100,du=101,fu=102,pu=103,mu=104,gu=200,xu=201,yu=202,_u=203,fc=204,pc=205,vu=206,Mu=207,Su=208,bu=209,wu=210,Eu=211,Tu=212,Au=213,Ru=214,za=0,ka=1,Ha=2,Cs=3,Ga=4,Va=5,Wa=6,Xa=7,vo=0,Cu=1,Pu=2,an=0,mc=1,gc=2,xc=3,Br=4,yc=5,_c=6,vc=7;var Mc=300,_n=301,kn=302,zr=303,kr=304,In=1e3,en=1001,qa=1002,Te=1003,Mo=1004;var Sc=1005;var pi=1006,Iu=1007;var rs=1008;var vi=1009,bc=1010,wc=1011,qs=1012,So=1013,qi=1014,Ui=1015,Yi=1016,bo=1017,wo=1018,as=1020,Ec=35902,Tc=35899,Ac=1021,Rc=1022,Zi=1023,sn=1026,on=1027,Cc=1028,Eo=1029,Hn=1030,To=1031;var Ao=1033,Hr=33776,Gr=33777,Vr=33778,Wr=33779,Ro=35840,Co=35841,Po=35842,Io=35843,Lo=36196,Do=37492,No=37496,Uo=37488,Fo=37489,Xr=37490,Oo=37491,Bo=37808,zo=37809,ko=37810,Ho=37811,Go=37812,Vo=37813,Wo=37814,Xo=37815,qo=37816,Yo=37817,Zo=37818,$o=37819,Ko=37820,Jo=37821,jo=36492,Qo=36494,tl=36495,el=36283,il=36284,qr=36285,nl=36286;var mr=2300,Ya=2301,Oa=2302,ec=2303,ic=2400,nc=2401,sc=2402;var Lu=3200;var Yr=0,Du=1,vn="",je="srgb",gr="srgb-linear",xr="linear",oe="srgb";var Ba=7680;var Nu=519,Uu=512,Fu=513,Ou=514,Pc=515,Bu=516,zu=517,Ic=518,Lc=519,Dc=35044,Ys=35048;var Nc="300 es",Li=2e3,Ps=2001;function Kd(s){for(let t=s.length-1;t>=0;--t)if(s[t]>=65535)return!0;return!1}var Jd={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Jd.Float16Array=Float16Array);function jd(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function yr(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function ku(){let s=yr("canvas");return s.style.display="block",s}var Rh={},Is=null;function _r(...s){let t="THREE."+s.shift();Is?Is("log",t,...s):console.log(t,...s)}function Hu(s){let t=s[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=s[1];e&&e.isStackTrace?s[0]+=" "+e.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function Bt(...s){s=Hu(s);let t="THREE."+s.shift();if(Is)Is("warn",t,...s);else{let e=s[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...s)}}function Ot(...s){s=Hu(s);let t="THREE."+s.shift();if(Is)Is("error",t,...s);else{let e=s[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...s)}}function nn(...s){let t=s.join(" ");t in Rh||(Rh[t]=!0,Bt(...s))}function Gu(s,t,e){return new Promise(function(i,n){function r(){switch(s.clientWaitSync(t,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:n();break;case s.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}var Vu={[za]:za,[Ha]:Wa,[Ga]:Ga,[Cs]:Va,[ka]:ka,[Wa]:Ha,[Xa]:Xa,[Va]:Cs},rn=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let r=n.indexOf(e);r!==-1&&n.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let r=0,a=n.length;r<a;r++)n[r].call(this,t);t.target=null}}},ai=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Ch=1234567,fr=Math.PI/180,Ls=180/Math.PI;function Gn(){let s=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(ai[s&255]+ai[s>>8&255]+ai[s>>16&255]+ai[s>>24&255]+"-"+ai[t&255]+ai[t>>8&255]+"-"+ai[t>>16&15|64]+ai[t>>24&255]+"-"+ai[e&63|128]+ai[e>>8&255]+"-"+ai[e>>16&255]+ai[e>>24&255]+ai[i&255]+ai[i>>8&255]+ai[i>>16&255]+ai[i>>24&255]).toLowerCase()}function te(s,t,e){return Math.max(t,Math.min(e,s))}function Uc(s,t){return(s%t+t)%t}function Qd(s,t,e,i,n){return i+(s-t)*(n-i)/(e-t)}function tf(s,t,e){return s!==t?(e-s)/(t-s):0}function pr(s,t,e){return(1-e)*s+e*t}function ef(s,t,e,i){return pr(s,t,1-Math.exp(-e*i))}function nf(s,t=1){return t-Math.abs(Uc(s,t*2)-t)}function sf(s,t,e){return s<=t?0:s>=e?1:(s=(s-t)/(e-t),s*s*(3-2*s))}function rf(s,t,e){return s<=t?0:s>=e?1:(s=(s-t)/(e-t),s*s*s*(s*(s*6-15)+10))}function af(s,t){return s+Math.floor(Math.random()*(t-s+1))}function of(s,t){return s+Math.random()*(t-s)}function lf(s){return s*(.5-Math.random())}function cf(s){s!==void 0&&(Ch=s);let t=Ch+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function hf(s){return s*fr}function uf(s){return s*Ls}function df(s){return s>0&&Number.isInteger(s)&&2**Math.round(Math.log2(s))===s}function ff(s){return Math.pow(2,Math.ceil(Math.log2(s)))}function Zr(s){return Math.pow(2,Math.floor(Math.log2(s)))}function pf(s,t,e,i,n){let r=Math.cos,a=Math.sin,o=r(e/2),l=a(e/2),c=r((t+i)/2),h=a((t+i)/2),u=r((t-i)/2),d=a((t-i)/2),f=r((i-t)/2),p=a((i-t)/2);switch(n){case"XYX":s.set(o*h,l*u,l*d,o*c);break;case"YZY":s.set(l*d,o*h,l*u,o*c);break;case"ZXZ":s.set(l*u,l*d,o*h,o*c);break;case"XZX":s.set(o*h,l*p,l*f,o*c);break;case"YXY":s.set(l*f,o*h,l*p,o*c);break;case"ZYZ":s.set(l*p,l*f,o*h,o*c);break;default:Bt("MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+n)}}function sl(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function Fc(s,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return s;let e=sl(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/e,-1)}function Oc(s,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return s;let e=sl(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*e)}var Ke={DEG2RAD:fr,RAD2DEG:Ls,generateUUID:Gn,clamp:te,euclideanModulo:Uc,mapLinear:Qd,inverseLerp:tf,lerp:pr,damp:ef,pingpong:nf,smoothstep:sf,smootherstep:rf,randInt:af,randFloat:of,randFloatSpread:lf,seededRandom:cf,degToRad:hf,radToDeg:uf,isPowerOfTwo:df,ceilPowerOfTwo:ff,floorPowerOfTwo:Zr,setQuaternionFromProperEuler:pf,normalize:Oc,denormalize:Fc},Gc=class Gc{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(te(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*i-a*n+t.x,this.y=r*n+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Gc.prototype.isVector2=!0;var Ft=Gc,Oe=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,r,a,o){let l=i[n+0],c=i[n+1],h=i[n+2],u=i[n+3],d=r[a+0],f=r[a+1],p=r[a+2],y=r[a+3];if(u!==y||l!==d||c!==f||h!==p){let m=l*d+c*f+h*p+u*y;m<0&&(d=-d,f=-f,p=-p,y=-y,m=-m);let g=1-o;if(m<.9995){let _=Math.acos(m),w=Math.sin(_);g=Math.sin(g*_)/w,o=Math.sin(o*_)/w,l=l*g+d*o,c=c*g+f*o,h=h*g+p*o,u=u*g+y*o}else{l=l*g+d*o,c=c*g+f*o,h=h*g+p*o,u=u*g+y*o;let _=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=_,c*=_,h*=_,u*=_}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,i,n,r,a){let o=i[n],l=i[n+1],c=i[n+2],h=i[n+3],u=r[a],d=r[a+1],f=r[a+2],p=r[a+3];return t[e]=o*p+h*u+l*f-c*d,t[e+1]=l*p+h*d+c*u-o*f,t[e+2]=c*p+h*f+o*d-l*u,t[e+3]=h*p-o*u-l*d-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(n/2),u=o(r/2),d=l(i/2),f=l(n/2),p=l(r/2);switch(a){case"XYZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"YXZ":this._x=d*h*u+c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"ZXY":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u-d*f*p;break;case"ZYX":this._x=d*h*u-c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u+d*f*p;break;case"YZX":this._x=d*h*u+c*f*p,this._y=c*f*u+d*h*p,this._z=c*h*p-d*f*u,this._w=c*h*u-d*f*p;break;case"XZY":this._x=d*h*u-c*f*p,this._y=c*f*u-d*h*p,this._z=c*h*p+d*f*u,this._w=c*h*u+d*f*p;break;default:Bt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],u=e[10],d=i+o+u;if(d>0){let f=.5/Math.sqrt(d+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(a-n)*f}else if(i>o&&i>u){let f=2*Math.sqrt(1+i-o-u);this._w=(h-l)/f,this._x=.25*f,this._y=(n+a)/f,this._z=(r+c)/f}else if(o>u){let f=2*Math.sqrt(1+o-i-u);this._w=(r-c)/f,this._x=(n+a)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+u-i-o);this._w=(a-n)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(te(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+n*c-r*l,this._y=n*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-n*o,this._w=a*h-i*o-n*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,n=-n,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Vc=class Vc{constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Ph.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Ph.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*n,this.y=r[1]*e+r[4]*i+r[7]*n,this.z=r[2]*e+r[5]*i+r[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=t.elements,a=1/(r[3]*e+r[7]*i+r[11]*n+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*n+r[12])*a,this.y=(r[1]*e+r[5]*i+r[9]*n+r[13])*a,this.z=(r[2]*e+r[6]*i+r[10]*n+r[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*n-o*i),h=2*(o*e-r*n),u=2*(r*i-a*e);return this.x=e+l*c+a*u-o*h,this.y=i+l*h+o*c-r*u,this.z=n+l*u+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*n,this.y=r[1]*e+r[5]*i+r[9]*n,this.z=r[2]*e+r[6]*i+r[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this.z=te(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this.z=te(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=n*l-r*o,this.y=r*a-i*l,this.z=i*o-n*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return Il.copy(this).projectOnVector(t),this.sub(Il)}reflect(t){return this.sub(Il.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(te(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};Vc.prototype.isVector3=!0;var L=Vc,Il=new L,Ph=new Oe,Wc=class Wc{constructor(t,e,i,n,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c)}set(t,e,i,n,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=n,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],u=i[7],d=i[2],f=i[5],p=i[8],y=n[0],m=n[3],g=n[6],_=n[1],w=n[4],v=n[7],T=n[2],S=n[5],x=n[8];return r[0]=a*y+o*_+l*T,r[3]=a*m+o*w+l*S,r[6]=a*g+o*v+l*x,r[1]=c*y+h*_+u*T,r[4]=c*m+h*w+u*S,r[7]=c*g+h*v+u*x,r[2]=d*y+f*_+p*T,r[5]=d*m+f*w+p*S,r[8]=d*g+f*v+p*x,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*r*h+i*o*l+n*r*c-n*a*l}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=h*a-o*c,d=o*l-h*r,f=c*r-a*l,p=e*u+i*d+n*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let y=1/p;return t[0]=u*y,t[1]=(n*c-h*i)*y,t[2]=(o*i-n*a)*y,t[3]=d*y,t[4]=(h*e-n*l)*y,t[5]=(n*r-o*e)*y,t[6]=f*y,t[7]=(i*l-c*e)*y,t[8]=(a*e-i*r)*y,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-n*c,n*l,-n*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return nn("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Ll.makeScale(t,e)),this}rotate(t){return nn("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Ll.makeRotation(-t)),this}translate(t,e){return nn("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Ll.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}};Wc.prototype.isMatrix3=!0;var Wt=Wc,Ll=new Wt,Ih=new Wt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Lh=new Wt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function mf(){let s={enabled:!0,workingColorSpace:gr,spaces:{},convert:function(n,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===oe&&(n.r=xn(n.r),n.g=xn(n.g),n.b=xn(n.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(n.applyMatrix3(this.spaces[r].toXYZ),n.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===oe&&(n.r=Rs(n.r),n.g=Rs(n.g),n.b=Rs(n.b))),n},workingToColorSpace:function(n,r){return this.convert(n,this.workingColorSpace,r)},colorSpaceToWorking:function(n,r){return this.convert(n,r,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===vn?xr:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,r=this.workingColorSpace){return n.fromArray(this.spaces[r].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,r,a){return n.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return s.define({[gr]:{primaries:t,whitePoint:i,transfer:xr,toXYZ:Ih,fromXYZ:Lh,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:je},outputColorSpaceConfig:{drawingBufferColorSpace:je}},[je]:{primaries:t,whitePoint:i,transfer:oe,toXYZ:Ih,fromXYZ:Lh,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:je}}}),s}var ie=mf();function xn(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function Rs(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var us,Za=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{us===void 0&&(us=yr("canvas")),us.width=t.width,us.height=t.height;let n=us.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=us}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=yr("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),r=n.data;for(let a=0;a<r.length;a++)r[a]=xn(r[a]/255)*255;return i.putImageData(n,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(xn(e[i]/255)*255):e[i]=xn(e[i]);return{data:e,width:t.width,height:t.height}}else return Bt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},gf=0,Ds=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:gf++}),this.uuid=Gn(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let r;if(Array.isArray(n)){r=[];for(let a=0,o=n.length;a<o;a++)n[a].isDataTexture?r.push(Dl(n[a].image)):r.push(Dl(n[a]))}else r=Dl(n);i.url=r}return e||(t.images[this.uuid]=i),i}};function Dl(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?Za.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(Bt("Texture: Unable to serialize Texture."),{})}var xf=0,Nl=new L,mi=class s extends rn{constructor(t=s.DEFAULT_IMAGE,e=s.DEFAULT_MAPPING,i=en,n=en,r=pi,a=rs,o=Zi,l=vi,c=s.DEFAULT_ANISOTROPY,h=vn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:xf++}),this.uuid=Gn(),this.name="",this.source=new Ds(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Ft(0,0),this.repeat=new Ft(1,1),this.center=new Ft(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Wt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Nl).x}get height(){return this.source.getSize(Nl).y}get depth(){return this.source.getSize(Nl).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){Bt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Bt(`Texture.setValues(): property '${e}' does not exist.`);continue}n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Mc)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case In:t.x=t.x-Math.floor(t.x);break;case en:t.x=t.x<0?0:1;break;case qa:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case In:t.y=t.y-Math.floor(t.y);break;case en:t.y=t.y<0?0:1;break;case qa:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};mi.DEFAULT_IMAGE=null;mi.DEFAULT_MAPPING=Mc;mi.DEFAULT_ANISOTROPY=1;var Xc=class Xc{constructor(t=0,e=0,i=0,n=1){this.x=t,this.y=e,this.z=i,this.w=n}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,n){return this.x=t,this.y=e,this.z=i,this.w=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*n+a[12]*r,this.y=a[1]*e+a[5]*i+a[9]*n+a[13]*r,this.z=a[2]*e+a[6]*i+a[10]*n+a[14]*r,this.w=a[3]*e+a[7]*i+a[11]*n+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=te(t.w,-1,1);this.w=2*Math.acos(e);let i=Math.sqrt(1-e*e);return i<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/i,this.y=t.y/i,this.z=t.z/i),this}setAxisAngleFromRotationMatrix(t){let e,i,n,r,l=t.elements,c=l[0],h=l[4],u=l[8],d=l[1],f=l[5],p=l[9],y=l[2],m=l[6],g=l[10];if(Math.abs(h-d)<.01&&Math.abs(u-y)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+d)<.1&&Math.abs(u+y)<.1&&Math.abs(p+m)<.1&&Math.abs(c+f+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let w=(c+1)/2,v=(f+1)/2,T=(g+1)/2,S=(h+d)/4,x=(u+y)/4,M=(p+m)/4;return w>v&&w>T?w<.01?(i=0,n=.707106781,r=.707106781):(i=Math.sqrt(w),n=S/i,r=x/i):v>T?v<.01?(i=.707106781,n=0,r=.707106781):(n=Math.sqrt(v),i=S/n,r=M/n):T<.01?(i=.707106781,n=.707106781,r=0):(r=Math.sqrt(T),i=x/r,n=M/r),this.set(i,n,r,e),this}let _=Math.sqrt((m-p)*(m-p)+(u-y)*(u-y)+(d-h)*(d-h));return Math.abs(_)<.001&&(_=1),this.x=(m-p)/_,this.y=(u-y)/_,this.z=(d-h)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=te(this.x,t.x,e.x),this.y=te(this.y,t.y,e.y),this.z=te(this.z,t.z,e.z),this.w=te(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=te(this.x,t,e),this.y=te(this.y,t,e),this.z=te(this.z,t,e),this.w=te(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(te(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Xc.prototype.isVector4=!0;var xe=Xc,$a=class extends rn{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:pi,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new xe(0,0,t,e),this.scissorTest=!1,this.viewport=new xe(0,0,t,e),this.textures=[];let n=i.count;for(let r=0;r<n;r++)this.textures[r]=new mi({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:pi,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=i,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let n=this._depthTexture;this.textures.length===0&&n!==null&&n.renderTarget===this&&(n.image.width=t,n.image.height=e,n.image.depth=i),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let n=Object.assign({},t.textures[e].image);this.textures[e].source=new Ds(n)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},wi=class extends $a{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},vr=class extends mi{constructor(t=null,e=1,i=1,n=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=Te,this.minFilter=Te,this.wrapR=en,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Ka=class extends mi{constructor(t=null,e=1,i=1,n=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=Te,this.minFilter=Te,this.wrapR=en,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var _o=class _o{constructor(t,e,i,n,r,a,o,l,c,h,u,d,f,p,y,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c,h,u,d,f,p,y,m)}set(t,e,i,n,r,a,o,l,c,h,u,d,f,p,y,m){let g=this.elements;return g[0]=t,g[4]=e,g[8]=i,g[12]=n,g[1]=r,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=y,g[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new _o().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,n=1/ds.setFromMatrixColumn(t,0).length(),r=1/ds.setFromMatrixColumn(t,1).length(),a=1/ds.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,r=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(n),c=Math.sin(n),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){let d=a*h,f=a*u,p=o*h,y=o*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=f+p*c,e[5]=d-y*c,e[9]=-o*l,e[2]=y-d*c,e[6]=p+f*c,e[10]=a*l}else if(t.order==="YXZ"){let d=l*h,f=l*u,p=c*h,y=c*u;e[0]=d+y*o,e[4]=p*o-f,e[8]=a*c,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=f*o-p,e[6]=y+d*o,e[10]=a*l}else if(t.order==="ZXY"){let d=l*h,f=l*u,p=c*h,y=c*u;e[0]=d-y*o,e[4]=-a*u,e[8]=p+f*o,e[1]=f+p*o,e[5]=a*h,e[9]=y-d*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let d=a*h,f=a*u,p=o*h,y=o*u;e[0]=l*h,e[4]=p*c-f,e[8]=d*c+y,e[1]=l*u,e[5]=y*c+d,e[9]=f*c-p,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let d=a*l,f=a*c,p=o*l,y=o*c;e[0]=l*h,e[4]=y-d*u,e[8]=p*u+f,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=f*u+p,e[10]=d-y*u}else if(t.order==="XZY"){let d=a*l,f=a*c,p=o*l,y=o*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=d*u+y,e[5]=a*h,e[9]=f*u-p,e[2]=p*u-f,e[6]=o*h,e[10]=y*u+d}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(yf,t,_f)}lookAt(t,e,i){let n=this.elements;return Si.subVectors(t,e),Si.lengthSq()===0&&(Si.z=1),Si.normalize(),An.crossVectors(i,Si),An.lengthSq()===0&&(Math.abs(i.z)===1?Si.x+=1e-4:Si.z+=1e-4,Si.normalize(),An.crossVectors(i,Si)),An.normalize(),ra.crossVectors(Si,An),n[0]=An.x,n[4]=ra.x,n[8]=Si.x,n[1]=An.y,n[5]=ra.y,n[9]=Si.y,n[2]=An.z,n[6]=ra.z,n[10]=Si.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],u=i[5],d=i[9],f=i[13],p=i[2],y=i[6],m=i[10],g=i[14],_=i[3],w=i[7],v=i[11],T=i[15],S=n[0],x=n[4],M=n[8],I=n[12],A=n[1],U=n[5],O=n[9],N=n[13],k=n[2],q=n[6],$=n[10],X=n[14],et=n[3],Y=n[7],tt=n[11],lt=n[15];return r[0]=a*S+o*A+l*k+c*et,r[4]=a*x+o*U+l*q+c*Y,r[8]=a*M+o*O+l*$+c*tt,r[12]=a*I+o*N+l*X+c*lt,r[1]=h*S+u*A+d*k+f*et,r[5]=h*x+u*U+d*q+f*Y,r[9]=h*M+u*O+d*$+f*tt,r[13]=h*I+u*N+d*X+f*lt,r[2]=p*S+y*A+m*k+g*et,r[6]=p*x+y*U+m*q+g*Y,r[10]=p*M+y*O+m*$+g*tt,r[14]=p*I+y*N+m*X+g*lt,r[3]=_*S+w*A+v*k+T*et,r[7]=_*x+w*U+v*q+T*Y,r[11]=_*M+w*O+v*$+T*tt,r[15]=_*I+w*N+v*X+T*lt,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],u=t[6],d=t[10],f=t[14],p=t[3],y=t[7],m=t[11],g=t[15],_=l*f-c*d,w=o*f-c*u,v=o*d-l*u,T=a*f-c*h,S=a*d-l*h,x=a*u-o*h;return e*(y*_-m*w+g*v)-i*(p*_-m*T+g*S)+n*(p*w-y*T+g*x)-r*(p*v-y*S+m*x)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(r*h-o*l)+n*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=t[9],d=t[10],f=t[11],p=t[12],y=t[13],m=t[14],g=t[15],_=e*o-i*a,w=e*l-n*a,v=e*c-r*a,T=i*l-n*o,S=i*c-r*o,x=n*c-r*l,M=h*y-u*p,I=h*m-d*p,A=h*g-f*p,U=u*m-d*y,O=u*g-f*y,N=d*g-f*m,k=_*N-w*O+v*U+T*A-S*I+x*M;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let q=1/k;return t[0]=(o*N-l*O+c*U)*q,t[1]=(n*O-i*N-r*U)*q,t[2]=(y*x-m*S+g*T)*q,t[3]=(d*S-u*x-f*T)*q,t[4]=(l*A-a*N-c*I)*q,t[5]=(e*N-n*A+r*I)*q,t[6]=(m*v-p*x-g*w)*q,t[7]=(h*x-d*v+f*w)*q,t[8]=(a*O-o*A+c*M)*q,t[9]=(i*A-e*O-r*M)*q,t[10]=(p*S-y*v+g*_)*q,t[11]=(u*v-h*S-f*_)*q,t[12]=(o*I-a*U-l*M)*q,t[13]=(e*U-i*I+n*M)*q,t[14]=(y*w-p*T-m*_)*q,t[15]=(h*T-u*w+d*_)*q,this}scale(t){let e=this.elements,i=t.x,n=t.y,r=t.z;return e[0]*=i,e[4]*=n,e[8]*=r,e[1]*=i,e[5]*=n,e[9]*=r,e[2]*=i,e[6]*=n,e[10]*=r,e[3]*=i,e[7]*=n,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),r=1-i,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-n*l,c*l+n*o,0,c*o+n*l,h*o+i,h*l-n*a,0,c*l-n*o,h*l+n*a,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,r,a){return this.set(1,i,r,0,t,1,a,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,u=o+o,d=r*c,f=r*h,p=r*u,y=a*h,m=a*u,g=o*u,_=l*c,w=l*h,v=l*u,T=i.x,S=i.y,x=i.z;return n[0]=(1-(y+g))*T,n[1]=(f+v)*T,n[2]=(p-w)*T,n[3]=0,n[4]=(f-v)*S,n[5]=(1-(d+g))*S,n[6]=(m+_)*S,n[7]=0,n[8]=(p+w)*x,n[9]=(m-_)*x,n[10]=(1-(d+y))*x,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements;t.x=n[12],t.y=n[13],t.z=n[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let a=ds.set(n[0],n[1],n[2]).length(),o=ds.set(n[4],n[5],n[6]).length(),l=ds.set(n[8],n[9],n[10]).length();r<0&&(a=-a),ki.copy(this);let c=1/a,h=1/o,u=1/l;return ki.elements[0]*=c,ki.elements[1]*=c,ki.elements[2]*=c,ki.elements[4]*=h,ki.elements[5]*=h,ki.elements[6]*=h,ki.elements[8]*=u,ki.elements[9]*=u,ki.elements[10]*=u,e.setFromRotationMatrix(ki),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,n,r,a,o=Li,l=!1){let c=this.elements,h=2*r/(e-t),u=2*r/(i-n),d=(e+t)/(e-t),f=(i+n)/(i-n),p,y;if(l)p=r/(a-r),y=a*r/(a-r);else if(o===Li)p=-(a+r)/(a-r),y=-2*a*r/(a-r);else if(o===Ps)p=-a/(a-r),y=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,n,r,a,o=Li,l=!1){let c=this.elements,h=2/(e-t),u=2/(i-n),d=-(e+t)/(e-t),f=-(i+n)/(i-n),p,y;if(l)p=1/(a-r),y=a/(a-r);else if(o===Li)p=-2/(a-r),y=-(a+r)/(a-r);else if(o===Ps)p=-1/(a-r),y=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=y,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}};_o.prototype.isMatrix4=!0;var pe=_o,ds=new L,ki=new pe,yf=new L(0,0,0),_f=new L(1,1,1),An=new L,ra=new L,Si=new L,Dh=new pe,Nh=new Oe,Di=class s{constructor(t=0,e=0,i=0,n=s.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,r=n[0],a=n[4],o=n[8],l=n[1],c=n[5],h=n[9],u=n[2],d=n[6],f=n[10];switch(e){case"XYZ":this._y=Math.asin(te(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(d,c),this._z=0);break;case"YXZ":this._x=Math.asin(-te(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(te(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-te(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(te(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-te(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:Bt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return Dh.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Dh,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return Nh.setFromEuler(this),this.setFromQuaternion(Nh,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Di.DEFAULT_ORDER="XYZ";var Mr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},vf=0,Uh=new L,fs=new Oe,dn=new pe,aa=new L,rr=new L,Mf=new L,Sf=new Oe,Fh=new L(1,0,0),Oh=new L(0,1,0),Bh=new L(0,0,1),zh={type:"added"},bf={type:"removed"},ps={type:"childadded",child:null},Ul={type:"childremoved",child:null},Fl=!0,Ol=!0,We=class s extends rn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:vf++}),this.uuid=Gn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let t=new L,e=new Di,i=new Oe,n=new L(1,1,1);function r(){i.setFromEuler(e,!1)}function a(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new pe},normalMatrix:{value:new Wt}}),this.matrix=new pe,this.matrixWorld=new pe,this.matrixAutoUpdate=Fl,this.matrixWorldAutoUpdate=Ol,this.matrixWorldNeedsUpdate=!1,this.layers=new Mr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return fs.setFromAxisAngle(t,e),this.quaternion.multiply(fs),this}rotateOnWorldAxis(t,e){return fs.setFromAxisAngle(t,e),this.quaternion.premultiply(fs),this}rotateX(t){return this.rotateOnAxis(Fh,t)}rotateY(t){return this.rotateOnAxis(Oh,t)}rotateZ(t){return this.rotateOnAxis(Bh,t)}translateOnAxis(t,e){return Uh.copy(t).applyQuaternion(this.quaternion),this.position.add(Uh.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Fh,t)}translateY(t){return this.translateOnAxis(Oh,t)}translateZ(t){return this.translateOnAxis(Bh,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(dn.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?aa.copy(t):aa.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),rr.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?dn.lookAt(rr,aa,this.up):dn.lookAt(aa,rr,this.up),this.quaternion.setFromRotationMatrix(dn),n&&(dn.extractRotation(n.matrixWorld),fs.setFromRotationMatrix(dn),this.quaternion.premultiply(fs.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Ot("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(zh),ps.child=t,this.dispatchEvent(ps),ps.child=null):Ot("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(bf),Ul.child=t,this.dispatchEvent(Ul),Ul.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),dn.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),dn.multiply(t.parent.matrixWorld)),t.applyMatrix4(dn),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(zh),ps.child=t,this.dispatchEvent(ps),ps.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let a=this.children[i].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let r=0,a=n.length;r<a;r++)n[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(rr,t,Mf),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(rr,Sf,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,n=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*n,r[13]+=i-r[1]*e-r[5]*i-r[9]*n,r[14]+=n-r[2]*e-r[6]*i-r[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1)===!0&&(i=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}return i}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};n.uuid=this.uuid,n.type=this.type,n.name=this.name,n.castShadow=this.castShadow,n.receiveShadow=this.receiveShadow,n.visible=this.visible,n.frustumCulled=this.frustumCulled,n.renderOrder=this.renderOrder,n.static=this.static,n.matrixAutoUpdate=this.matrixAutoUpdate,n.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(n.count=this.count),this.isInstancedMesh&&(n.type="InstancedMesh",n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(n.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(o=>({...o})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(t.shapes,u)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));n.material=o}else n.material=r(t.materials,this.material);if(this.children.length>0){n.children=[];for(let o=0;o<this.children.length;o++)n.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];n.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),u=a(t.shapes),d=a(t.skeletons),f=a(t.animations),p=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),d.length>0&&(i.skeletons=d),f.length>0&&(i.animations=f),p.length>0&&(i.nodes=p)}return i.object=n,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return nn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Fl}static set DEFAULT_MATRIX_AUTO_UPDATE(t){nn('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),Fl=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return nn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Ol}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){nn('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),Ol=t}};We.DEFAULT_UP=new L(0,1,0);var qt=class extends We{constructor(){super(),this.isGroup=!0,this.type="Group"}},wf={type:"move"},Ns=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new qt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new qt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new L,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new L),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new qt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new L,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new L,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let n=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let y of t.hand.values()){let m=e.getJointPose(y,i),g=this._getHandJoint(c,y);m!==null&&(g.matrix.fromArray(m.transform.matrix),g.matrix.decompose(g.position,g.quaternion,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=m.radius),g.visible=m!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],d=h.position.distanceTo(u.position),f=.02,p=.005;c.inputState.pinching&&d>f+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&d<=f-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(n=e.getPose(t.targetRaySpace,i),n===null&&r!==null&&(n=r),n!==null&&(o.matrix.fromArray(n.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,n.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(n.linearVelocity)):o.hasLinearVelocity=!1,n.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(n.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(wf)))}return o!==null&&(o.visible=n!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new qt;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},Wu={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Hi={h:0,s:0,l:0},Kn={h:0,s:0,l:0};function Bl(s,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?s+(t-s)*6*e:e<1/2?t:e<2/3?s+(t-s)*6*(2/3-e):s}var Ut=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=je){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,ie.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=ie.workingColorSpace){return this.r=t,this.g=e,this.b=i,ie.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=ie.workingColorSpace){if(t=Uc(t,1),e=te(e,0,1),i=te(i,0,1),e===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+e):i+e-i*e,a=2*i-r;this.r=Bl(a,r,t+1/3),this.g=Bl(a,r,t),this.b=Bl(a,r,t-1/3)}return ie.colorSpaceToWorking(this,n),this}setStyle(t,e=je){function i(r){r!==void 0&&parseFloat(r)<1&&Bt("Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=n[1],o=n[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Bt("Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=n[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Bt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=je){let i=Wu[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Bt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=xn(t.r),this.g=xn(t.g),this.b=xn(t.b),this}copyLinearToSRGB(t){return this.r=Rs(t.r),this.g=Rs(t.g),this.b=Rs(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=je){return ie.workingToColorSpace(oi.copy(this),t),Math.round(te(oi.r*255,0,255))*65536+Math.round(te(oi.g*255,0,255))*256+Math.round(te(oi.b*255,0,255))}getHexString(t=je){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=ie.workingColorSpace){ie.workingToColorSpace(oi.copy(this),e);let i=oi.r,n=oi.g,r=oi.b,a=Math.max(i,n,r),o=Math.min(i,n,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case i:l=(n-r)/u+(n<r?6:0);break;case n:l=(r-i)/u+2;break;case r:l=(i-n)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=ie.workingColorSpace){return ie.workingToColorSpace(oi.copy(this),e),t.r=oi.r,t.g=oi.g,t.b=oi.b,t}getStyle(t=je){ie.workingToColorSpace(oi.copy(this),t);let e=oi.r,i=oi.g,n=oi.b;return t!==je?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(n*255)})`}offsetHSL(t,e,i){return this.getHSL(Hi),this.setHSL(Hi.h+t,Hi.s+e,Hi.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(Hi),t.getHSL(Kn),Hi.s===0&&(Hi.h=Kn.h),Kn.s===0&&(Kn.h=Hi.h);let i=pr(Hi.h,Kn.h,e),n=pr(Hi.s,Kn.s,e),r=pr(Hi.l,Kn.l,e);return this.setHSL(i,n,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*n,this.g=r[1]*e+r[4]*i+r[7]*n,this.b=r[2]*e+r[5]*i+r[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},oi=new Ut;Ut.NAMES=Wu;var Sr=class s{constructor(t,e=1,i=1e3){this.isFog=!0,this.name="",this.color=new Ut(t),this.near=e,this.far=i}clone(){return new s(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},br=class extends We{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Di,this.environmentIntensity=1,this.environmentRotation=new Di,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},Gi=new L,fn=new L,zl=new L,pn=new L,ms=new L,gs=new L,kh=new L,kl=new L,Hl=new L,Gl=new L,Vl=new xe,Wl=new xe,Xl=new xe,Us=class s{constructor(t=new L,e=new L,i=new L){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,n){n.subVectors(i,e),Gi.subVectors(t,e),n.cross(Gi);let r=n.lengthSq();return r>0?n.multiplyScalar(1/Math.sqrt(r)):n.set(0,0,0)}static getBarycoord(t,e,i,n,r){Gi.subVectors(n,e),fn.subVectors(i,e),zl.subVectors(t,e);let a=Gi.dot(Gi),o=Gi.dot(fn),l=Gi.dot(zl),c=fn.dot(fn),h=fn.dot(zl),u=a*c-o*o;if(u===0)return r.set(0,0,0),null;let d=1/u,f=(c*l-o*h)*d,p=(a*h-o*l)*d;return r.set(1-f-p,p,f)}static containsPoint(t,e,i,n){return this.getBarycoord(t,e,i,n,pn)===null?!1:pn.x>=0&&pn.y>=0&&pn.x+pn.y<=1}static getInterpolation(t,e,i,n,r,a,o,l){return this.getBarycoord(t,e,i,n,pn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,pn.x),l.addScaledVector(a,pn.y),l.addScaledVector(o,pn.z),l)}static getInterpolatedAttribute(t,e,i,n,r,a){return Vl.setScalar(0),Wl.setScalar(0),Xl.setScalar(0),Vl.fromBufferAttribute(t,e),Wl.fromBufferAttribute(t,i),Xl.fromBufferAttribute(t,n),a.setScalar(0),a.addScaledVector(Vl,r.x),a.addScaledVector(Wl,r.y),a.addScaledVector(Xl,r.z),a}static isFrontFacing(t,e,i,n){return Gi.subVectors(i,e),fn.subVectors(t,e),Gi.cross(fn).dot(n)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,n){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[n]),this}setFromAttributeAndIndices(t,e,i,n){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Gi.subVectors(this.c,this.b),fn.subVectors(this.a,this.b),Gi.cross(fn).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return s.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return s.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,n,r){return s.getInterpolation(t,this.a,this.b,this.c,e,i,n,r)}containsPoint(t){return s.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return s.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,n=this.b,r=this.c,a,o;ms.subVectors(n,i),gs.subVectors(r,i),kl.subVectors(t,i);let l=ms.dot(kl),c=gs.dot(kl);if(l<=0&&c<=0)return e.copy(i);Hl.subVectors(t,n);let h=ms.dot(Hl),u=gs.dot(Hl);if(h>=0&&u<=h)return e.copy(n);let d=l*u-h*c;if(d<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(i).addScaledVector(ms,a);Gl.subVectors(t,r);let f=ms.dot(Gl),p=gs.dot(Gl);if(p>=0&&f<=p)return e.copy(r);let y=f*c-l*p;if(y<=0&&c>=0&&p<=0)return o=c/(c-p),e.copy(i).addScaledVector(gs,o);let m=h*p-f*u;if(m<=0&&u-h>=0&&f-p>=0)return kh.subVectors(r,n),o=(u-h)/(u-h+(f-p)),e.copy(n).addScaledVector(kh,o);let g=1/(m+y+d);return a=y*g,o=d*g,e.copy(i).addScaledVector(ms,a).addScaledVector(gs,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Ln=class{constructor(t=new L(1/0,1/0,1/0),e=new L(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Vi.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Vi.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Vi.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Vi):Vi.fromBufferAttribute(r,a),Vi.applyMatrix4(t.matrixWorld),this.expandByPoint(Vi);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),oa.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),oa.copy(i.boundingBox)),oa.applyMatrix4(t.matrixWorld),this.union(oa)}let n=t.children;for(let r=0,a=n.length;r<a;r++)this.expandByObject(n[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,Vi),Vi.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(ar),la.subVectors(this.max,ar),xs.subVectors(t.a,ar),ys.subVectors(t.b,ar),_s.subVectors(t.c,ar),!ql(Ef,xs,ys,_s,la)))return!1;Rn.subVectors(ys,xs),Cn.subVectors(_s,ys),Jn.subVectors(xs,_s);let e=[0,-Rn.z,Rn.y,0,-Cn.z,Cn.y,0,-Jn.z,Jn.y,Rn.z,0,-Rn.x,Cn.z,0,-Cn.x,Jn.z,0,-Jn.x,-Rn.y,Rn.x,0,-Cn.y,Cn.x,0,-Jn.y,Jn.x,0];return ql(e,xs,ys,_s,la)?(ca.crossVectors(Rn,Cn),e=[ca.x,ca.y,ca.z],ql(e,xs,ys,_s,la)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Vi).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Vi).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(mn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),mn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),mn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),mn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),mn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),mn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),mn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),mn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(mn),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},mn=[new L,new L,new L,new L,new L,new L,new L,new L],Vi=new L,oa=new Ln,xs=new L,ys=new L,_s=new L,Rn=new L,Cn=new L,Jn=new L,ar=new L,la=new L,ca=new L,jn=new L,Ef=[1,0,0,0,1,0,0,0,1];function ql(s,t,e,i,n){for(let r=0,a=s.length-3;r<=a;r+=3){jn.fromArray(s,r);let o=n.x*Math.abs(jn.x)+n.y*Math.abs(jn.y)+n.z*Math.abs(jn.z),l=t.dot(jn),c=e.dot(jn),h=i.dot(jn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var Fe=new L,ha=new Ft,Tf=0,ci=class extends rn{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Tf++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=Dc,this.updateRanges=[],this.gpuType=Ui,this.version=0,this._normalizationScale=t!==void 0?sl(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let n=0,r=this.itemSize;n<r;n++)this.array[t+n]=e.array[i+n];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)ha.fromBufferAttribute(this,e),ha.applyMatrix3(t),this.setXY(e,ha.x,ha.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)Fe.fromBufferAttribute(this,e),Fe.applyMatrix3(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)Fe.fromBufferAttribute(this,e),Fe.applyMatrix4(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)Fe.fromBufferAttribute(this,e),Fe.applyNormalMatrix(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)Fe.fromBufferAttribute(this,e),Fe.transformDirection(t),this.setXYZ(e,Fe.x,Fe.y,Fe.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Fc(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Oc(t,this.array)}};var wr=class extends ci{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var Er=class extends ci{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var ue=class extends ci{constructor(t,e,i){super(new Float32Array(t),e,i)}},Af=new Ln,or=new L,Yl=new L,Dn=class{constructor(t=new L,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):Af.setFromPoints(t).getCenter(i);let n=0;for(let r=0,a=t.length;r<a;r++)n=Math.max(n,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(n),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;or.subVectors(t,this.center);let e=or.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),n=(i-this.radius)*.5;this.center.addScaledVector(or,n/i),this.radius+=n}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Yl.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(or.copy(t.center).add(Yl)),this.expandByPoint(or.copy(t.center).sub(Yl))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},Rf=0,Ii=new pe,Zl=new We,vs=new L,bi=new Ln,lr=new Ln,Qi=new L,ua=new L,da=new L,Ie=class s extends rn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Rf++}),this.uuid=Gn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Kd(t)?Er:wr)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new Wt().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(t),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Ii.makeRotationFromQuaternion(t),this.applyMatrix4(Ii),this}rotateX(t){return Ii.makeRotationX(t),this.applyMatrix4(Ii),this}rotateY(t){return Ii.makeRotationY(t),this.applyMatrix4(Ii),this}rotateZ(t){return Ii.makeRotationZ(t),this.applyMatrix4(Ii),this}translate(t,e,i){return Ii.makeTranslation(t,e,i),this.applyMatrix4(Ii),this}scale(t,e,i){return Ii.makeScale(t,e,i),this.applyMatrix4(Ii),this}lookAt(t){return Zl.lookAt(t),Zl.updateMatrix(),this.applyMatrix4(Zl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(vs).negate(),this.translate(vs.x,vs.y,vs.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let n=0,r=t.length;n<r;n++){let a=t[n];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new ue(i,3))}else{let i=Math.min(t.length,e.count);for(let n=0;n<i;n++){let r=t[n];e.setXYZ(n,r.x,r.y,r.z||0)}t.length>e.count&&Bt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Ln);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ot("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new L(-1/0,-1/0,-1/0),new L(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,n=e.length;i<n;i++){let r=e[i];bi.setFromBufferAttribute(r),this.morphTargetsRelative?(ua.addVectors(this.boundingBox.min,bi.min),da.addVectors(this.boundingBox.max,bi.max),this.boundingBox.expandByPoint(ua),this.boundingBox.expandByPoint(da)):(this.boundingBox.expandByPoint(bi.min),this.boundingBox.expandByPoint(bi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ot('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Dn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Ot("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new L,1/0);return}if(t){let i=this.boundingSphere.center;if(bi.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];lr.setFromBufferAttribute(o),this.morphTargetsRelative?(ua.addVectors(bi.min,lr.min),da.addVectors(bi.max,lr.max),bi.expandByPoint(ua),bi.expandByPoint(da)):(bi.expandByPoint(lr.min),bi.expandByPoint(lr.max))}bi.getCenter(i);let n=0;for(let r=0,a=t.count;r<a;r++)Qi.fromBufferAttribute(t,r),n=Math.max(n,i.distanceToSquared(Qi));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)Qi.fromBufferAttribute(o,c),l&&(vs.fromBufferAttribute(t,c),Qi.add(vs)),n=Math.max(n,i.distanceToSquared(Qi))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&Ot('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Ot("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,n=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new ci(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let I=0;I<i.count;I++)o[I]=new L,l[I]=new L;let h=new L,u=new L,d=new L,f=new Ft,p=new Ft,y=new Ft,m=new L,g=new L;function _(I,A,U){c[I]=c[A]=c[U]=1,h.fromBufferAttribute(i,I),u.fromBufferAttribute(i,A),d.fromBufferAttribute(i,U),f.fromBufferAttribute(r,I),p.fromBufferAttribute(r,A),y.fromBufferAttribute(r,U),u.sub(h),d.sub(h),p.sub(f),y.sub(f);let O=1/(p.x*y.y-y.x*p.y);isFinite(O)&&(m.copy(u).multiplyScalar(y.y).addScaledVector(d,-p.y).multiplyScalar(O),g.copy(d).multiplyScalar(p.x).addScaledVector(u,-y.x).multiplyScalar(O),o[I].add(m),o[A].add(m),o[U].add(m),l[I].add(g),l[A].add(g),l[U].add(g))}let w=this.groups;w.length===0&&(w=[{start:0,count:t.count}]);for(let I=0,A=w.length;I<A;++I){let U=w[I],O=U.start,N=U.count;for(let k=O,q=Math.min(t.count,O+N);k<q;k+=3)_(t.getX(k+0),t.getX(k+1),t.getX(k+2))}let v=new L,T=new L,S=new L,x=new L;function M(I){S.fromBufferAttribute(n,I),x.copy(S);let A=o[I];v.copy(A),v.sub(S.multiplyScalar(S.dot(A))).normalize(),v.lengthSq()===0&&(Math.abs(x.x)<.9?v.set(1,0,0):v.set(0,1,0),v.crossVectors(x,v).normalize()),T.crossVectors(x,A);let O=T.dot(l[I])<0?-1:1;a.setXYZW(I,v.x,v.y,v.z,O)}for(let I=0,A=i.count;I<A;++I)c[I]&&M(I);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new ci(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let d=0,f=i.count;d<f;d++)i.setXYZ(d,0,0,0);let n=new L,r=new L,a=new L,o=new L,l=new L,c=new L,h=new L,u=new L;if(t)for(let d=0,f=t.count;d<f;d+=3){let p=t.getX(d+0),y=t.getX(d+1),m=t.getX(d+2);n.fromBufferAttribute(e,p),r.fromBufferAttribute(e,y),a.fromBufferAttribute(e,m),h.subVectors(a,r),u.subVectors(n,r),h.cross(u),o.fromBufferAttribute(i,p),l.fromBufferAttribute(i,y),c.fromBufferAttribute(i,m),o.add(h),l.add(h),c.add(h),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(y,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let d=0,f=e.count;d<f;d+=3)n.fromBufferAttribute(e,d+0),r.fromBufferAttribute(e,d+1),a.fromBufferAttribute(e,d+2),h.subVectors(a,r),u.subVectors(n,r),h.cross(u),i.setXYZ(d+0,h.x,h.y,h.z),i.setXYZ(d+1,h.x,h.y,h.z),i.setXYZ(d+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)Qi.fromBufferAttribute(t,e),Qi.normalize(),t.setXYZ(e,Qi.x,Qi.y,Qi.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,u=o.normalized,d=new c.constructor(l.length*h),f=0,p=0;for(let y=0,m=l.length;y<m;y++){o.isInterleavedBufferAttribute?f=l[y]*o.data.stride+o.offset:f=l[y]*h;for(let g=0;g<h;g++)d[p++]=c[f++]}return new ci(d,h,u)}if(this.index===null)return Bt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new s,i=this.index.array,n=this.attributes;for(let o in n){let l=n[o],c=t(l,i);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let d=c[h],f=t(d,i);l.push(f)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let n={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,d=c.length;u<d;u++){let f=c[u];h.push(f.toJSON(t.data))}h.length>0&&(n[l]=h,r=!0)}r&&(t.data.morphAttributes=n,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let n=t.attributes;for(let c in n){let h=n[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],u=r[c];for(let d=0,f=u.length;d<f;d++)h.push(u[d].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},Ja=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=Dc,this.updateRanges=[],this.version=0,this.uuid=Gn()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,i){t*=this.stride,i*=e.stride;for(let n=0,r=this.stride;n<r;n++)this.array[t+n]=e.array[i+n];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=Hh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);let i=new this.array.constructor(t.arrayBuffers[e]),n=new this.constructor(i,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=Hh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let i={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return i.usage=this.usage,i}};function Hh(s){return s.buffer._uuid===void 0&&(s.buffer._uuid=Gn()),s.byteOffset===0&&s.byteLength===s.buffer.byteLength?s.buffer._uuid:s.buffer._uuid+":"+s.byteOffset+":"+s.byteLength}var fi=new L,Tr=class s{constructor(t,e,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=i,this.normalized=n,this._normalizationScale=t!==void 0?sl(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,i=this.data.count;e<i;e++)fi.fromBufferAttribute(this,e),fi.applyMatrix4(t),this.setXYZ(e,fi.x,fi.y,fi.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)fi.fromBufferAttribute(this,e),fi.applyNormalMatrix(t),this.setXYZ(e,fi.x,fi.y,fi.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)fi.fromBufferAttribute(this,e),fi.transformDirection(t),this.setXYZ(e,fi.x,fi.y,fi.z);return this}getComponent(t,e){let i=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.data.array[t*this.data.stride+this.offset+e]=i,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.data.array[t+0]=e,this.data.array[t+1]=i,this}setXYZ(t,e,i,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this.data.array[t+3]=r,this}clone(t){if(t===void 0){_r("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return new ci(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new s(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){_r("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):Fc(t,this.data.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):Oc(t,this.data.array)}},$l=new L,Cf=new L,Pf=new Wt,Wi=class{constructor(t=new L(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,n){return this.normal.set(t,e,i),this.constant=n,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let n=$l.subVectors(i,e).cross(Cf.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(n,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let n=t.delta($l),r=this.normal.dot(n);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(n,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||Pf.getNormalMatrix(t),n=this.coplanarPoint($l).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},If=0,Ni=class extends rn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:If++}),this.uuid=Gn(),this.name="",this.type="Material",this.blending=zn,this.side=Bn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=fc,this.blendDst=pc,this.blendEquation=ss,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ut(0,0,0),this.blendAlpha=0,this.depthFunc=Cs,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Nu,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ba,this.stencilZFail=Ba,this.stencilZPass=Ba,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){Bt(`Material: parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Bt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function n(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=n(t.textures),a=n(t.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Ut().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new Wi().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new Ft().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Ft().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let n=e.length;i=new Array(n);for(let r=0;r!==n;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Qe=class extends Ni{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new Ut(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},Ms,cr=new L,Ss=new L,bs=new L,ws=new Ft,hr=new Ft,Xu=new pe,fa=new L,ur=new L,pa=new L,Gh=new Ft,Kl=new Ft,Vh=new Ft,hi=class extends We{constructor(t=new Qe){if(super(),this.isSprite=!0,this.type="Sprite",Ms===void 0){Ms=new Ie;let e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),i=new Ja(e,5);Ms.setIndex([0,1,2,0,2,3]),Ms.setAttribute("position",new Tr(i,3,0,!1)),Ms.setAttribute("uv",new Tr(i,2,3,!1))}this.geometry=Ms,this.material=t,this.center=new Ft(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&Ot('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Ss.setFromMatrixScale(this.matrixWorld),Xu.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),bs.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Ss.multiplyScalar(-bs.z);let i=this.material.rotation,n,r;i!==0&&(r=Math.cos(i),n=Math.sin(i));let a=this.center;ma(fa.set(-.5,-.5,0),bs,a,Ss,n,r),ma(ur.set(.5,-.5,0),bs,a,Ss,n,r),ma(pa.set(.5,.5,0),bs,a,Ss,n,r),Gh.set(0,0),Kl.set(1,0),Vh.set(1,1);let o=t.ray.intersectTriangle(fa,ur,pa,!1,cr);if(o===null&&(ma(ur.set(-.5,.5,0),bs,a,Ss,n,r),Kl.set(0,1),o=t.ray.intersectTriangle(fa,pa,ur,!1,cr),o===null))return;let l=t.ray.origin.distanceTo(cr);l<t.near||l>t.far||e.push({distance:l,point:cr.clone(),uv:Us.getInterpolation(cr,fa,ur,pa,Gh,Kl,Vh,new Ft),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this.count=t.count,this}toJSON(t){let e=super.toJSON(t);return e.object.center=this.center.toArray(),e.object.count=this.count,e}};function ma(s,t,e,i,n,r){ws.subVectors(s,e).addScalar(.5).multiply(i),n!==void 0?(hr.x=r*ws.x-n*ws.y,hr.y=n*ws.x+r*ws.y):hr.copy(ws),s.copy(t),s.x+=hr.x,s.y+=hr.y,s.applyMatrix4(Xu)}var gn=new L,Jl=new L,ga=new L,xa=new L,Fs=class{constructor(t=new L,e=new L(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,gn)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=gn.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(gn.copy(this.origin).addScaledVector(this.direction,e),gn.distanceToSquared(t))}distanceSqToSegment(t,e,i,n){Jl.copy(t).add(e).multiplyScalar(.5),ga.copy(e).sub(t).normalize(),xa.copy(this.origin).sub(Jl);let r=t.distanceTo(e)*.5,a=-this.direction.dot(ga),o=xa.dot(this.direction),l=-xa.dot(ga),c=xa.lengthSq(),h=Math.abs(1-a*a),u,d,f,p;if(h>0)if(u=a*l-o,d=a*o-l,p=r*h,u>=0)if(d>=-p)if(d<=p){let y=1/h;u*=y,d*=y,f=u*(u+a*d+2*o)+d*(a*u+d+2*l)+c}else d=r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d=-r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;else d<=-p?(u=Math.max(0,-(-a*r+o)),d=u>0?-r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c):d<=p?(u=0,d=Math.min(Math.max(-r,-l),r),f=d*(d+2*l)+c):(u=Math.max(0,-(a*r+o)),d=u>0?r:Math.min(Math.max(-r,-l),r),f=-u*u+d*(d+2*l)+c);else d=a>0?-r:r,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),n&&n.copy(Jl).addScaledVector(ga,d),f}intersectSphere(t,e){if(t.radius<0)return null;gn.subVectors(t.center,this.origin);let i=gn.dot(this.direction),n=gn.dot(gn)-i*i,r=t.radius*t.radius;if(n>r)return null;let a=Math.sqrt(r-n),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,n,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(i=(t.min.x-d.x)*c,n=(t.max.x-d.x)*c):(i=(t.max.x-d.x)*c,n=(t.min.x-d.x)*c),h>=0?(r=(t.min.y-d.y)*h,a=(t.max.y-d.y)*h):(r=(t.max.y-d.y)*h,a=(t.min.y-d.y)*h),i>a||r>n||((r>i||isNaN(i))&&(i=r),(a<n||isNaN(n))&&(n=a),u>=0?(o=(t.min.z-d.z)*u,l=(t.max.z-d.z)*u):(o=(t.max.z-d.z)*u,l=(t.min.z-d.z)*u),i>l||o>n)||((o>i||i!==i)&&(i=o),(l<n||n!==n)&&(n=l),n<0)?null:this.at(i>=0?i:n,e)}intersectsBox(t){return this.intersectBox(t,gn)!==null}intersectTriangle(t,e,i,n,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,u=t.x-a.x,d=t.y-a.y,f=t.z-a.z,p=e.x-a.x,y=e.y-a.y,m=e.z-a.z,g=i.x-a.x,_=i.y-a.y,w=i.z-a.z,v=Math.abs(l),T=Math.abs(c),S=Math.abs(h),x,M,I,A,U,O,N,k,q,$,X,et;if(v>=T&&v>=S?(I=l,O=u,q=p,et=g,l>=0?(x=c,M=h,A=d,U=f,N=y,k=m,$=_,X=w):(x=h,M=c,A=f,U=d,N=m,k=y,$=w,X=_)):T>=S?(I=c,O=d,q=y,et=_,c>=0?(x=h,M=l,A=f,U=u,N=m,k=p,$=w,X=g):(x=l,M=h,A=u,U=f,N=p,k=m,$=g,X=w)):(I=h,O=f,q=m,et=w,h>=0?(x=l,M=c,A=u,U=d,N=p,k=y,$=g,X=_):(x=c,M=l,A=d,U=u,N=y,k=p,$=_,X=g)),I===0)return null;let Y=x/I,tt=M/I,lt=1/I,pt=A-Y*O,Gt=U-tt*O,K=N-Y*q,ht=k-tt*q,mt=$-Y*et,R=X-tt*et,C=mt*ht-R*K,W=pt*R-Gt*mt,At=K*Gt-ht*pt;if(n){if(C<0||W<0||At<0)return null}else if((C<0||W<0||At<0)&&(C>0||W>0||At>0))return null;let ct=C+W+At;if(ct===0)return null;let Tt=lt*(C*O+W*q+At*et);return(ct>0?Tt<0:Tt>0)?null:this.at(Tt/ct,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ze=class extends Ni{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ut(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Di,this.combine=vo,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},Wh=new pe,Qn=new Fs,ya=new Dn,Xh=new L,_a=new L,va=new L,Ma=new L,qh=new L,Yh=new L,Zh=new L,Sa=new Ft,ba=new Ft,wa=new Ft,jl=new xe,Ea=new xe,$h=new L,Ta=new L,ot=class extends We{constructor(t=new Ie,e=new Ze){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,i){let n=this.geometry,r=n.attributes[t],a=n.morphAttributes[t],o=n.morphTargetsRelative;i.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){Ea.setScalar(0);for(let c=0,h=a.length;c<h;c++){let u=l[c];u!==0&&(jl.fromBufferAttribute(a[c],e),o?Ea.addScaledVector(jl,u):Ea.addScaledVector(jl.sub(i),u))}i.add(Ea)}return i}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.material,r=this.matrixWorld;n!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),ya.copy(i.boundingSphere),ya.applyMatrix4(r),Qn.copy(t.ray).recast(t.near),!(ya.containsPoint(Qn.origin)===!1&&(Qn.intersectSphere(ya,Xh)===null||Qn.origin.distanceToSquared(Xh)>(t.far-t.near)**2))&&(Wh.copy(r).invert(),Qn.copy(t.ray).applyMatrix4(Wh),!(i.boundingBox!==null&&Qn.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,Qn)))}_computeIntersections(t,e,i){let n,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,d=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,y=d.length;p<y;p++){let m=d[p],g=a[m.materialIndex],_=Math.max(m.start,f.start),w=Math.min(o.count,Math.min(m.start+m.count,f.start+f.count));for(let v=_,T=w;v<T;v+=3){let S=o.getX(v),x=o.getX(v+1),M=o.getX(v+2);n=Aa(this,g,t,i,c,h,u,S,x,M),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=m.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),y=Math.min(o.count,f.start+f.count);for(let m=p,g=y;m<g;m+=3){let _=o.getX(m),w=o.getX(m+1),v=o.getX(m+2);n=Aa(this,a,t,i,c,h,u,_,w,v),n&&(n.faceIndex=Math.floor(m/3),e.push(n))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,y=d.length;p<y;p++){let m=d[p],g=a[m.materialIndex],_=Math.max(m.start,f.start),w=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let v=_,T=w;v<T;v+=3){let S=v,x=v+1,M=v+2;n=Aa(this,g,t,i,c,h,u,S,x,M),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=m.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),y=Math.min(l.count,f.start+f.count);for(let m=p,g=y;m<g;m+=3){let _=m,w=m+1,v=m+2;n=Aa(this,a,t,i,c,h,u,_,w,v),n&&(n.faceIndex=Math.floor(m/3),e.push(n))}}}};function Lf(s,t,e,i,n,r,a,o){let l;if(t.side===ti?l=i.intersectTriangle(a,r,n,!0,o):l=i.intersectTriangle(n,r,a,t.side===Bn,o),l===null)return null;Ta.copy(o),Ta.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(Ta);return c<e.near||c>e.far?null:{distance:c,point:Ta.clone(),object:s}}function Aa(s,t,e,i,n,r,a,o,l,c){s.getVertexAttribute("position",o,_a),s.getVertexAttribute("position",l,va),s.getVertexAttribute("position",c,Ma);let h=Lf(s,t,e,i,_a,va,Ma,$h);if(h){let u=new L;Us.getBarycoord($h,_a,va,Ma,u),n&&(s.getVertexAttribute("uv",o,Sa),s.getVertexAttribute("uv",l,ba),s.getVertexAttribute("uv",c,wa),h.uv=new Ft().addScaledVector(Sa,u.x).addScaledVector(ba,u.y).addScaledVector(wa,u.z)),r&&(s.getVertexAttribute("uv1",o,Sa),s.getVertexAttribute("uv1",l,ba),s.getVertexAttribute("uv1",c,wa),h.uv1=new Ft().addScaledVector(Sa,u.x).addScaledVector(ba,u.y).addScaledVector(wa,u.z)),a&&(s.getVertexAttribute("normal",o,qh),s.getVertexAttribute("normal",l,Yh),s.getVertexAttribute("normal",c,Zh),h.normal=new L().addScaledVector(qh,u.x).addScaledVector(Yh,u.y).addScaledVector(Zh,u.z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let d={a:o,b:l,c,normal:new L,materialIndex:0};Us.getNormal(_a,va,Ma,d.normal),h.face=d,h.barycoord=u}return h}var ja=class extends mi{constructor(t=null,e=1,i=1,n,r,a,o,l,c=Te,h=Te,u,d){super(null,a,o,l,c,h,n,r,u,d),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var ts=new Dn,Df=new Ft(.5,.5),Ra=new L,Nn=class{constructor(t=new Wi,e=new Wi,i=new Wi,n=new Wi,r=new Wi,a=new Wi){this.planes=[t,e,i,n,r,a]}set(t,e,i,n,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(n),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=Li,i=!1){let n=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],u=r[5],d=r[6],f=r[7],p=r[8],y=r[9],m=r[10],g=r[11],_=r[12],w=r[13],v=r[14],T=r[15];if(n[0].setComponents(c-a,f-h,g-p,T-_).normalize(),n[1].setComponents(c+a,f+h,g+p,T+_).normalize(),n[2].setComponents(c+o,f+u,g+y,T+w).normalize(),n[3].setComponents(c-o,f-u,g-y,T-w).normalize(),i)n[4].setComponents(l,d,m,v).normalize(),n[5].setComponents(c-l,f-d,g-m,T-v).normalize();else if(n[4].setComponents(c-l,f-d,g-m,T-v).normalize(),e===Li)n[5].setComponents(c+l,f+d,g+m,T+v).normalize();else if(e===Ps)n[5].setComponents(l,d,m,v).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),ts.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),ts.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(ts)}intersectsSprite(t){ts.center.set(0,0,0);let e=Df.distanceTo(t.center);return ts.radius=.7071067811865476+e,ts.applyMatrix4(t.matrixWorld),this.intersectsSphere(ts)}intersectsSphere(t){let e=this.planes,i=t.center,n=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<n)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let n=e[i];if(Ra.x=n.normal.x>0?t.max.x:t.min.x,Ra.y=n.normal.y>0?t.max.y:t.min.y,Ra.z=n.normal.z>0?t.max.z:t.min.z,n.distanceToPoint(Ra)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Kh=new pe,Qa=class s{constructor(){this.coordinateSystem=Li,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let n=0;n<e.length;n++){let r=e[n];Kh.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[n]===void 0&&(i[n]=new Nn),i[n].setFromProjectionMatrix(Kh,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let n=0;n<t._count;n++)e[n]===void 0&&(e[n]=new Nn),e[n].copy(i[n]);return this._count=t._count,this}clone(){return new s().copy(this)}};var es=class extends Ni{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Ut(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},to=new L,eo=new L,Jh=new pe,dr=new Fs,Ca=new Dn,Ql=new L,jh=new L,Os=class extends We{constructor(t=new Ie,e=new es){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[0];for(let n=1,r=e.count;n<r;n++)to.fromBufferAttribute(e,n-1),eo.fromBufferAttribute(e,n),i[n]=i[n-1],i[n]+=to.distanceTo(eo);t.setAttribute("lineDistance",new ue(i,1))}else Bt("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,r=t.params.Line.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Ca.copy(i.boundingSphere),Ca.applyMatrix4(n),Ca.radius+=r,t.ray.intersectsSphere(Ca)===!1)return;Jh.copy(n).invert(),dr.copy(t.ray).applyMatrix4(Jh);let o=r/n.getMaxScaleOnAxis(),l=o*o,c=this.isLineSegments?2:1,h=i.index,d=i.attributes.position;if(h!==null){let f=Math.max(0,a.start),p=Math.min(h.count,a.start+a.count);for(let y=f,m=p-1;y<m;y+=c){let g=h.getX(y),_=h.getX(y+1),w=Pa(this,t,dr,l,g,_,y);w&&e.push(w)}if(this.isLineLoop){let y=h.getX(p-1),m=h.getX(f),g=Pa(this,t,dr,l,y,m,p-1);g&&e.push(g)}}else{let f=Math.max(0,a.start),p=Math.min(d.count,a.start+a.count);for(let y=f,m=p-1;y<m;y+=c){let g=Pa(this,t,dr,l,y,y+1,y);g&&e.push(g)}if(this.isLineLoop){let y=Pa(this,t,dr,l,p-1,f,p-1);y&&e.push(y)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Pa(s,t,e,i,n,r,a){let o=s.geometry.attributes.position;if(to.fromBufferAttribute(o,n),eo.fromBufferAttribute(o,r),e.distanceSqToSegment(to,eo,Ql,jh)>i)return;Ql.applyMatrix4(s.matrixWorld);let c=t.ray.origin.distanceTo(Ql);if(!(c<t.near||c>t.far))return{distance:c,point:jh.clone().applyMatrix4(s.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:s}}var io=class extends Ni{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Ut(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},Qh=new pe,rc=new Fs,Ia=new Dn,La=new L,Ar=class extends We{constructor(t=new Ie,e=new io){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,r=t.params.Points.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Ia.copy(i.boundingSphere),Ia.applyMatrix4(n),Ia.radius+=r,t.ray.intersectsSphere(Ia)===!1)return;Qh.copy(n).invert(),rc.copy(t.ray).applyMatrix4(Qh);let o=r/n.getMaxScaleOnAxis(),l=o*o,c=i.index,u=i.attributes.position;if(c!==null){let d=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let p=d,y=f;p<y;p++){let m=c.getX(p);La.fromBufferAttribute(u,m),tu(La,m,l,n,t,e,this)}}else{let d=Math.max(0,a.start),f=Math.min(u.count,a.start+a.count);for(let p=d,y=f;p<y;p++)La.fromBufferAttribute(u,p),tu(La,p,l,n,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function tu(s,t,e,i,n,r,a){let o=rc.distanceSqToPoint(s);if(o<e){let l=new L;rc.closestPointToPoint(s,l),l.applyMatrix4(i);let c=n.ray.origin.distanceTo(l);if(c<n.near||c>n.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var Rr=class extends mi{constructor(t=[],e=_n,i,n,r,a,o,l,c,h){super(t,e,i,n,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},Cr=class extends mi{constructor(t,e,i,n,r,a,o,l,c){super(t,e,i,n,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var yn=class extends mi{constructor(t,e,i=qi,n,r,a,o=Te,l=Te,c,h=sn,u=1){if(h!==sn&&h!==on)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let d={width:t,height:e,depth:u};super(d,n,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Ds(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},Pr=class extends yn{constructor(t,e=qi,i=_n,n,r,a=Te,o=Te,l,c=sn){let h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,i,n,r,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},Ir=class extends mi{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Jt=class s extends Ie{constructor(t=1,e=1,i=1,n=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:n,heightSegments:r,depthSegments:a};let o=this;n=Math.floor(n),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],d=0,f=0;p("z","y","x",-1,-1,i,e,t,a,r,0),p("z","y","x",1,-1,i,e,-t,a,r,1),p("x","z","y",1,1,t,i,e,n,a,2),p("x","z","y",1,-1,t,i,-e,n,a,3),p("x","y","z",1,-1,t,e,i,n,r,4),p("x","y","z",-1,-1,t,e,-i,n,r,5),this.setIndex(l),this.setAttribute("position",new ue(c,3)),this.setAttribute("normal",new ue(h,3)),this.setAttribute("uv",new ue(u,2));function p(y,m,g,_,w,v,T,S,x,M,I){let A=v/x,U=T/M,O=v/2,N=T/2,k=S/2,q=x+1,$=M+1,X=0,et=0,Y=new L;for(let tt=0;tt<$;tt++){let lt=tt*U-N;for(let pt=0;pt<q;pt++){let Gt=pt*A-O;Y[y]=Gt*_,Y[m]=lt*w,Y[g]=k,c.push(Y.x,Y.y,Y.z),Y[y]=0,Y[m]=0,Y[g]=S>0?1:-1,h.push(Y.x,Y.y,Y.z),u.push(pt/x),u.push(1-tt/M),X+=1}}for(let tt=0;tt<M;tt++)for(let lt=0;lt<x;lt++){let pt=d+lt+q*tt,Gt=d+lt+q*(tt+1),K=d+(lt+1)+q*(tt+1),ht=d+(lt+1)+q*tt;l.push(pt,Gt,ht),l.push(Gt,K,ht),et+=6}o.addGroup(f,et,I),f+=et,d+=X}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};var ae=class s extends Ie{constructor(t=1,e=1,i=1,n=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:n,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;n=Math.floor(n),r=Math.floor(r);let h=[],u=[],d=[],f=[],p=0,y=[],m=i/2,g=0;_(),a===!1&&(t>0&&w(!0),e>0&&w(!1)),this.setIndex(h),this.setAttribute("position",new ue(u,3)),this.setAttribute("normal",new ue(d,3)),this.setAttribute("uv",new ue(f,2));function _(){let v=new L,T=new L,S=0,x=(e-t)/i;for(let M=0;M<=r;M++){let I=[],A=M/r,U=A*(e-t)+t;for(let O=0;O<=n;O++){let N=O/n,k=N*l+o,q=Math.sin(k),$=Math.cos(k);T.x=U*q,T.y=-A*i+m,T.z=U*$,u.push(T.x,T.y,T.z),v.set(q,x,$).normalize(),d.push(v.x,v.y,v.z),f.push(N,1-A),I.push(p++)}y.push(I)}for(let M=0;M<n;M++)for(let I=0;I<r;I++){let A=y[I][M],U=y[I+1][M],O=y[I+1][M+1],N=y[I][M+1];(t>0||I!==0)&&(h.push(A,U,N),S+=3),(e>0||I!==r-1)&&(h.push(U,O,N),S+=3)}c.addGroup(g,S,0),g+=S}function w(v){let T=p,S=new Ft,x=new L,M=0,I=v===!0?t:e,A=v===!0?1:-1;for(let O=1;O<=n;O++)u.push(0,m*A,0),d.push(0,A,0),f.push(.5,.5),p++;let U=p;for(let O=0;O<=n;O++){let k=O/n*l+o,q=Math.cos(k),$=Math.sin(k);x.x=I*$,x.y=m*A,x.z=I*q,u.push(x.x,x.y,x.z),d.push(0,A,0),S.x=q*.5+.5,S.y=$*.5*A+.5,f.push(S.x,S.y),p++}for(let O=0;O<n;O++){let N=T+O,k=U+O;v===!0?h.push(k,k+1,N):h.push(k+1,k,N),M+=3}c.addGroup(g,M,v===!0?1:2),g+=M}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Bs=class s extends ae{constructor(t=1,e=1,i=32,n=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,i,n,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:i,heightSegments:n,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new s(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},no=class s extends Ie{constructor(t=[],e=[],i=1,n=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:i,detail:n};let r=[],a=[];o(n),c(i),h(),this.setAttribute("position",new ue(r,3)),this.setAttribute("normal",new ue(r.slice(),3)),this.setAttribute("uv",new ue(a,2)),n===0?this.computeVertexNormals():this.normalizeNormals();function o(_){let w=new L,v=new L,T=new L;for(let S=0;S<e.length;S+=3)f(e[S+0],w),f(e[S+1],v),f(e[S+2],T),l(w,v,T,_)}function l(_,w,v,T){let S=T+1,x=[];for(let M=0;M<=S;M++){x[M]=[];let I=_.clone().lerp(v,M/S),A=w.clone().lerp(v,M/S),U=S-M;for(let O=0;O<=U;O++)O===0&&M===S?x[M][O]=I:x[M][O]=I.clone().lerp(A,O/U)}for(let M=0;M<S;M++)for(let I=0;I<2*(S-M)-1;I++){let A=Math.floor(I/2);I%2===0?(d(x[M][A+1]),d(x[M+1][A]),d(x[M][A])):(d(x[M][A+1]),d(x[M+1][A+1]),d(x[M+1][A]))}}function c(_){let w=new L;for(let v=0;v<r.length;v+=3)w.x=r[v+0],w.y=r[v+1],w.z=r[v+2],w.normalize().multiplyScalar(_),r[v+0]=w.x,r[v+1]=w.y,r[v+2]=w.z}function h(){let _=new L;for(let w=0;w<r.length;w+=3){_.x=r[w+0],_.y=r[w+1],_.z=r[w+2];let v=m(_)/2/Math.PI+.5,T=g(_)/Math.PI+.5;a.push(v,1-T)}p(),u()}function u(){for(let _=0;_<a.length;_+=6){let w=a[_+0],v=a[_+2],T=a[_+4],S=Math.max(w,v,T),x=Math.min(w,v,T);S>.9&&x<.1&&(w<.2&&(a[_+0]+=1),v<.2&&(a[_+2]+=1),T<.2&&(a[_+4]+=1))}}function d(_){r.push(_.x,_.y,_.z)}function f(_,w){let v=_*3;w.x=t[v+0],w.y=t[v+1],w.z=t[v+2]}function p(){let _=new L,w=new L,v=new L,T=new L,S=new Ft,x=new Ft,M=new Ft;for(let I=0,A=0;I<r.length;I+=9,A+=6){_.set(r[I+0],r[I+1],r[I+2]),w.set(r[I+3],r[I+4],r[I+5]),v.set(r[I+6],r[I+7],r[I+8]),S.set(a[A+0],a[A+1]),x.set(a[A+2],a[A+3]),M.set(a[A+4],a[A+5]),T.copy(_).add(w).add(v).divideScalar(3);let U=m(T);y(S,A+0,_,U),y(x,A+2,w,U),y(M,A+4,v,U)}}function y(_,w,v,T){T<0&&_.x===1&&(a[w]=_.x-1),v.x===0&&v.z===0&&(a[w]=T/2/Math.PI+.5)}function m(_){return Math.atan2(_.z,-_.x)}function g(_){return Math.atan2(-_.y,Math.sqrt(_.x*_.x+_.z*_.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.vertices,t.indices,t.radius,t.detail)}};var zs=class s extends no{constructor(t=1,e=0){let i=(1+Math.sqrt(5))/2,n=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(n,r,t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new s(t.radius,t.detail)}};var Be=class s extends Ie{constructor(t=1,e=1,i=1,n=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:n};let r=t/2,a=e/2,o=Math.floor(i),l=Math.floor(n),c=o+1,h=l+1,u=t/o,d=e/l,f=[],p=[],y=[],m=[];for(let g=0;g<h;g++){let _=g*d-a;for(let w=0;w<c;w++){let v=w*u-r;p.push(v,-_,0),y.push(0,0,1),m.push(w/o),m.push(1-g/l)}}for(let g=0;g<l;g++)for(let _=0;_<o;_++){let w=_+c*g,v=_+c*(g+1),T=_+1+c*(g+1),S=_+1+c*g;f.push(w,v,S),f.push(v,T,S)}this.setIndex(f),this.setAttribute("position",new ue(p,3)),this.setAttribute("normal",new ue(y,3)),this.setAttribute("uv",new ue(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.widthSegments,t.heightSegments)}},Xi=class s extends Ie{constructor(t=.5,e=1,i=32,n=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:i,phiSegments:n,thetaStart:r,thetaLength:a},i=Math.max(3,i),n=Math.max(1,n);let o=[],l=[],c=[],h=[],u=t,d=(e-t)/n,f=new L,p=new Ft;for(let y=0;y<=n;y++){for(let m=0;m<=i;m++){let g=r+m/i*a;f.x=u*Math.cos(g),f.y=u*Math.sin(g),l.push(f.x,f.y,f.z),c.push(0,0,1),p.x=(f.x/e+1)/2,p.y=(f.y/e+1)/2,h.push(p.x,p.y)}u+=d}for(let y=0;y<n;y++){let m=y*(i+1);for(let g=0;g<i;g++){let _=g+m,w=_,v=_+i+1,T=_+i+2,S=_+1;o.push(w,v,S),o.push(v,T,S)}}this.setIndex(o),this.setAttribute("position",new ue(l,3)),this.setAttribute("normal",new ue(c,3)),this.setAttribute("uv",new ue(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}};var yi=class s extends Ie{constructor(t=1,e=32,i=16,n=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:n,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new L,d=new L,f=[],p=[],y=[],m=[];for(let g=0;g<=i;g++){let _=[],w=g/i,v=a+w*o,T=t*Math.cos(v),S=Math.sqrt(t*t-T*T),x=0;g===0&&a===0?x=.5/e:g===i&&l===Math.PI&&(x=-.5/e);for(let M=0;M<=e;M++){let I=M/e,A=n+I*r;u.x=-S*Math.cos(A),u.y=T,u.z=S*Math.sin(A),p.push(u.x,u.y,u.z),d.copy(u).normalize(),y.push(d.x,d.y,d.z),m.push(I+x,1-w),_.push(c++)}h.push(_)}for(let g=0;g<i;g++)for(let _=0;_<e;_++){let w=h[g][_+1],v=h[g][_],T=h[g+1][_],S=h[g+1][_+1];(g!==0||a>0)&&f.push(w,v,S),(g!==i-1||l<Math.PI)&&f.push(v,T,S)}this.setIndex(f),this.setAttribute("position",new ue(p,3)),this.setAttribute("normal",new ue(y,3)),this.setAttribute("uv",new ue(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var ks=class s extends Ie{constructor(t=1,e=.4,i=12,n=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:i,tubularSegments:n,arc:r,thetaStart:a,thetaLength:o},i=Math.floor(i),n=Math.floor(n);let l=[],c=[],h=[],u=[],d=new L,f=new L,p=new L;for(let y=0;y<=i;y++){let m=a+y/i*o;for(let g=0;g<=n;g++){let _=g/n*r;f.x=(t+e*Math.cos(m))*Math.cos(_),f.y=(t+e*Math.cos(m))*Math.sin(_),f.z=e*Math.sin(m),c.push(f.x,f.y,f.z),d.x=t*Math.cos(_),d.y=t*Math.sin(_),p.subVectors(f,d).normalize(),h.push(p.x,p.y,p.z),u.push(g/n),u.push(y/i)}}for(let y=1;y<=i;y++)for(let m=1;m<=n;m++){let g=(n+1)*y+m-1,_=(n+1)*(y-1)+m-1,w=(n+1)*(y-1)+m,v=(n+1)*y+m;l.push(g,_,v),l.push(_,w,v)}this.setIndex(l),this.setAttribute("position",new ue(c,3)),this.setAttribute("normal",new ue(h,3)),this.setAttribute("uv",new ue(u,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function os(s){let t={};for(let e in s){t[e]={};for(let i in s[e]){let n=s[e][i];if(eu(n))n.isRenderTargetTexture?(Bt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone();else if(Array.isArray(n))if(eu(n[0])){let r=[];for(let a=0,o=n.length;a<o;a++)r[a]=n[a].clone();t[e][i]=r}else t[e][i]=n.slice();else t[e][i]=n}}return t}function ui(s){let t={};for(let e=0;e<s.length;e++){let i=os(s[e]);for(let n in i)t[n]=i[n]}return t}function eu(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function Nf(s){let t=[];for(let e=0;e<s.length;e++)t.push(s[e].clone());return t}function Bc(s){let t=s.getRenderTarget();return t===null?s.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:ie.workingColorSpace}var qu={clone:os,merge:ui},Uf=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ff=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,_i=class extends Ni{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Uf,this.fragmentShader=Ff,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=os(t.uniforms),this.uniformsGroups=Nf(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let n in this.uniforms){let a=this.uniforms[n].value;a&&a.isTexture?e.uniforms[n]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[n]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[n]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[n]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[n]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[n]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[n]={type:"m4",value:a.toArray()}:e.uniforms[n]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let n=t.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=e[n.value]||null;break;case"c":this.uniforms[i].value=new Ut().setHex(n.value);break;case"v2":this.uniforms[i].value=new Ft().fromArray(n.value);break;case"v3":this.uniforms[i].value=new L().fromArray(n.value);break;case"v4":this.uniforms[i].value=new xe().fromArray(n.value);break;case"m3":this.uniforms[i].value=new Wt().fromArray(n.value);break;case"m4":this.uniforms[i].value=new pe().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},so=class extends _i{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},nt=class extends Ni{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Ut(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ut(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yr,this.normalScale=new Ft(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Di,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}};var Hs=class extends Ni{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Ut(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Ut(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Yr,this.normalScale=new Ft(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Di,this.combine=vo,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.envMapIntensity=t.envMapIntensity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},ro=class extends Ni{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Lu,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},ao=class extends Ni{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function Es(s,t){return!s||s.constructor===t?s:typeof t.BYTES_PER_ELEMENT=="number"?new t(s):Array.prototype.slice.call(s)}function Da(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}var Un=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],r=e[i-1];i:{t:{let a;e:{n:if(!(t<n)){for(let o=i+2;;){if(n===void 0){if(t<r)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=n,n=e[++i],t<n)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(n=r,r=e[--i-1],t>=r)break t}a=i,i=0;break e}break i}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(n=e[i],r=e[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,n)}return this.interpolate_(i,r,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,r=t*n;for(let a=0;a!==n;++a)e[a]=i[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},oo=class extends Un{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ic,endingEnd:ic}}intervalChanged_(t,e,i){let n=this.parameterPositions,r=t-2,a=t+1,o=n[r],l=n[a];if(o===void 0)switch(this.getSettings_().endingStart){case nc:r=t,o=2*e-i;break;case sc:r=n.length-2,o=e+n[r]-n[r+1];break;default:r=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case nc:a=t,l=2*i-e;break;case sc:a=1,l=i+n[1]-n[0];break;default:a=t-1,l=e}let c=(i-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(i-e)/(n-e),y=p*p,m=y*p,g=-d*m+2*d*y-d*p,_=(1+d)*m+(-1.5-2*d)*y+(-.5+d)*p+1,w=(-1-f)*m+(1.5+f)*y+.5*p,v=f*m-f*y;for(let T=0;T!==o;++T)r[T]=g*a[h+T]+_*a[c+T]+w*a[l+T]+v*a[u+T];return r}},lo=class extends Un{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(n-e),u=1-h;for(let d=0;d!==o;++d)r[d]=a[c+d]*u+a[l+d]*h;return r}},co=class extends Un{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},ho=class extends Un{interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let p=(i-e)/(n-e),y=1-p;for(let m=0;m!==o;++m)r[m]=a[c+m]*y+a[l+m]*p;return r}let d=o*2,f=t-1;for(let p=0;p!==o;++p){let y=a[c+p],m=a[l+p],g=f*d+p*2,_=u[g],w=u[g+1],v=t*d+p*2,T=h[v],S=h[v+1],x=Bf(i,e,_,T,n);r[p]=Yu(x,y,w,S,m)}return r}};function Yu(s,t,e,i,n){let r=1-s;return r*r*r*t+3*r*r*s*e+3*r*s*s*i+s*s*s*n}function Of(s,t,e,i,n){let r=1-s;return 3*r*r*(e-t)+6*r*s*(i-e)+3*s*s*(n-i)}function Bf(s,t,e,i,n){let r=(s-t)/(n-t);for(let a=0;a<8;a++){let o=Yu(r,t,e,i,n)-s;if(Math.abs(o)<1e-10)break;let l=Of(r,t,e,i,n);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var Ei=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Es(e,this.TimeBufferType),this.values=Es(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Es(t.times,Array),values:Es(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n),Da(t.settings)&&(i.settings={inTangents:Es(t.settings.inTangents,Array),outTangents:Es(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new co(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new lo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new oo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new ho(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case mr:e=this.InterpolantFactoryMethodDiscrete;break;case Ya:e=this.InterpolantFactoryMethodLinear;break;case Oa:e=this.InterpolantFactoryMethodSmooth;break;case ec:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Bt("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return mr;case this.InterpolantFactoryMethodLinear:return Ya;case this.InterpolantFactoryMethodSmooth:return Oa;case this.InterpolantFactoryMethodBezier:return ec}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t;Da(this.settings)&&(iu(this.settings.inTangents,t),iu(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t;Da(this.settings)&&(nu(this.settings.inTangents,t),nu(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,n=i.length,r=0,a=n-1;for(;r!==n&&i[r]<t;)++r;for(;a!==-1&&i[a]>e;)--a;if(++a,r!==0||a!==n){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Ot("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,r=i.length;r===0&&(Ot("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Ot("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Ot("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(n!==void 0&&jd(n))for(let o=0,l=n.length;o!==l;++o){let c=n[o];if(isNaN(c)){Ot("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===Oa,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(n)l=!0;else{let u=o*i,d=u-i,f=u+i;for(let p=0;p!==i;++p){let y=e[u+p];if(y!==e[d+p]||y!==e[f+p]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let u=o*i,d=a*i;for(let f=0;f!==i;++f)e[d+f]=e[u+f]}++a}}if(r>0){t[a]=t[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,n=new i(this.name,t,e);return n.createInterpolant=this.createInterpolant,Da(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function iu(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]+=t}function nu(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]*=t}Ei.prototype.ValueTypeName="";Ei.prototype.TimeBufferType=Float32Array;Ei.prototype.ValueBufferType=Float32Array;Ei.prototype.DefaultInterpolation=Ya;var Fn=class extends Ei{constructor(t,e,i){super(t,e,i)}};Fn.prototype.ValueTypeName="bool";Fn.prototype.ValueBufferType=Array;Fn.prototype.DefaultInterpolation=mr;Fn.prototype.InterpolantFactoryMethodLinear=void 0;Fn.prototype.InterpolantFactoryMethodSmooth=void 0;var uo=class extends Ei{constructor(t,e,i,n){super(t,e,i,n)}};uo.prototype.ValueTypeName="color";var fo=class extends Ei{constructor(t,e,i,n){super(t,e,i,n)}};fo.prototype.ValueTypeName="number";var po=class extends Un{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(n-e),c=t*o;for(let h=c+o;c!==h;c+=4)Oe.slerpFlat(r,0,a,c-o,a,c,l);return r}},Lr=class extends Ei{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new po(this.times,this.values,this.getValueSize(),t)}};Lr.prototype.ValueTypeName="quaternion";Lr.prototype.InterpolantFactoryMethodSmooth=void 0;var On=class extends Ei{constructor(t,e,i){super(t,e,i)}};On.prototype.ValueTypeName="string";On.prototype.ValueBufferType=Array;On.prototype.DefaultInterpolation=mr;On.prototype.InterpolantFactoryMethodLinear=void 0;On.prototype.InterpolantFactoryMethodSmooth=void 0;var mo=class extends Ei{constructor(t,e,i,n){super(t,e,i,n)}};mo.prototype.ValueTypeName="vector";var go=class{constructor(t,e,i){let n=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&n.onStart!==void 0&&n.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,n.onProgress!==void 0&&n.onProgress(h,a,o),a===o&&(r=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(h){n.onError!==void 0&&n.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,d=c.length;u<d;u+=2){let f=c[u],p=c[u+1];if(f.global&&(f.lastIndex=0),f.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},Zu=new go,xo=class{constructor(t){this.manager=t!==void 0?t:Zu,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,r){i.load(t,n,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};xo.DEFAULT_MATERIAL_NAME="__DEFAULT";var Gs=class extends We{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Ut(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},Dr=class extends Gs{constructor(t,e,i){super(t,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(We.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ut(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},tc=new pe,su=new L,ru=new L,Nr=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.filterNode=null,this.shadowNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Ft(512,512),this.mapType=vi,this.map=null,this.mapPass=null,this.matrix=new pe,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Nn,this._frameExtents=new Ft(1,1),this._viewportCount=1,this._viewports=[new xe(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;su.setFromMatrixPosition(t.matrixWorld),e.position.copy(su),ru.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(ru),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,i,n){tc.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),i.setFromProjectionMatrix(tc,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=n?n.z/r.x:1,o=n?n.w/r.y:1,l=n?n.x/r.x:0,c=n?n.y/r.y:0;t.coordinateSystem===Ps||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(tc)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this.filterNode=t.filterNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.autoUpdate=this.autoUpdate,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},Na=new L,Ua=new Oe,tn=new L,Ur=class extends We{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new pe,this.projectionMatrix=new pe,this.projectionMatrixInverse=new pe,this.coordinateSystem=Li,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Na,Ua,tn),tn.x===1&&tn.y===1&&tn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Na,Ua,tn.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){let n=super.updateWorldMatrix(t,e,i);return this.matrixWorld.decompose(Na,Ua,tn),tn.x===1&&tn.y===1&&tn.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Na,Ua,tn.set(1,1,1)).invert(),n}clone(){return new this.constructor().copy(this)}},Pn=new L,au=new Ft,ou=new Ft,li=class extends Ur{constructor(t=50,e=1,i=.1,n=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=n,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Ls*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(fr*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Ls*2*Math.atan(Math.tan(fr*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){Pn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Pn.x,Pn.y).multiplyScalar(-t/Pn.z),Pn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Pn.x,Pn.y).multiplyScalar(-t/Pn.z)}getViewSize(t,e){return this.getViewBounds(t,au,ou),e.subVectors(ou,au)}setViewOffset(t,e,i,n,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(fr*.5*this.fov)/this.zoom,i=2*e,n=this.aspect*i,r=-.5*n,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*n/l,e-=a.offsetY*i/c,n*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+n,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var ac=class extends Nr{constructor(){super(new li(90,1,.5,500)),this.isPointLightShadow=!0}},Fr=class extends Gs{constructor(t,e,i=0,n=2){super(t,e),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=n,this.shadow=new ac}get power(){return this.intensity*4*Math.PI}set power(t){this.intensity=t/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.decay=t.decay,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.decay=this.decay,e.object.shadow=this.shadow.toJSON(),e}},Or=class extends Ur{constructor(t=-1,e=1,i=1,n=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=n,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,n,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,n=(this.top+this.bottom)/2,r=i-t,a=i+t,o=n+e,l=n-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},oc=class extends Nr{constructor(){super(new Or(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Vs=class extends Gs{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(We.DEFAULT_UP),this.updateMatrix(),this.target=new We,this.shadow=new oc}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var Ts=-90,As=1,Ws=class extends We{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let n=new li(Ts,As,t,e);n.layers=this.layers,this.add(n);let r=new li(Ts,As,t,e);r.layers=this.layers,this.add(r);let a=new li(Ts,As,t,e);a.layers=this.layers,this.add(a);let o=new li(Ts,As,t,e);o.layers=this.layers,this.add(o);let l=new li(Ts,As,t,e);l.layers=this.layers,this.add(l);let c=new li(Ts,As,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,n,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===Li)i.up.set(0,1,0),i.lookAt(1,0,0),n.up.set(0,1,0),n.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Ps)i.up.set(0,-1,0),i.lookAt(-1,0,0),n.up.set(0,-1,0),n.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:n}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,u=t.getRenderTarget(),d=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let y=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(i,0,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=y,t.setRenderTarget(i,5,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,d,f),t.xr.enabled=p,i.texture.needsPMREMUpdate=!0}},yo=class extends li{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var zc="\\[\\]\\.:\\/",zf=new RegExp("["+zc+"]","g"),kc="[^"+zc+"]",kf="[^"+zc.replace("\\.","")+"]",Hf=/((?:WC+[\/:])*)/.source.replace("WC",kc),Gf=/(WCOD+)?/.source.replace("WCOD",kf),Vf=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",kc),Wf=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",kc),Xf=new RegExp("^"+Hf+Gf+Vf+Wf+"$"),qf=["material","materials","bones","map"],Fa=["__proto__","constructor","prototype"],lc=class{constructor(t,e,i){let n=i||_e.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,n)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,n=this._bindings[i];n!==void 0&&n.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let n=this._targetGroup.nCachedObjects_,r=i.length;n!==r;++n)i[n].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},_e=class s{constructor(t,e,i){this.path=e,this.parsedPath=i||s.parseTrackName(e),this.node=s.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new s.Composite(t,e,i):new s(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(zf,"")}static parseTrackName(t){let e=Xf.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let r=i.nodeName.substring(n+1);qf.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,r=e.propertyIndex;if(t||(t=s.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Bt("PropertyBinding: No target node found for track: "+this.path+".");return}if(Fa.includes(i)||Fa.includes(e.objectIndex)||Fa.includes(n)||Fa.includes(r)){Ot("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){Ot("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Ot("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Ot("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Ot("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Ot("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){Ot("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){Ot("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[n];if(a===void 0){let c=e.nodeName;Ot("PropertyBinding: Trying to update property for track: "+c+"."+n+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry){Ot("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Ot("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Ot("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=n;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};_e.Composite=lc;_e.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};_e.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};_e.prototype.GetterByBindingType=[_e.prototype._getValue_direct,_e.prototype._getValue_array,_e.prototype._getValue_arrayElement,_e.prototype._getValue_toArray];_e.prototype.SetterByBindingTypeAndVersioning=[[_e.prototype._setValue_direct,_e.prototype._setValue_direct_setNeedsUpdate,_e.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[_e.prototype._setValue_array,_e.prototype._setValue_array_setNeedsUpdate,_e.prototype._setValue_array_setMatrixWorldNeedsUpdate],[_e.prototype._setValue_arrayElement,_e.prototype._setValue_arrayElement_setNeedsUpdate,_e.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[_e.prototype._setValue_fromArray,_e.prototype._setValue_fromArray_setNeedsUpdate,_e.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var ey=new Float32Array(1);var qc=class qc{constructor(t,e,i,n){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,n){let r=this.elements;return r[0]=t,r[2]=e,r[1]=i,r[3]=n,this}};qc.prototype.isMatrix2=!0;var cc=qc;function Hc(s,t,e,i){let n=Yf(i);switch(e){case Ac:return s*t;case Cc:return s*t/n.components*n.byteLength;case Eo:return s*t/n.components*n.byteLength;case Hn:return s*t*2/n.components*n.byteLength;case To:return s*t*2/n.components*n.byteLength;case Rc:return s*t*3/n.components*n.byteLength;case Zi:return s*t*4/n.components*n.byteLength;case Ao:return s*t*4/n.components*n.byteLength;case Hr:case Gr:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case Vr:case Wr:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Co:case Io:return Math.max(s,16)*Math.max(t,8)/4;case Ro:case Po:return Math.max(s,8)*Math.max(t,8)/2;case Lo:case Do:case Uo:case Fo:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case No:case Xr:case Oo:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Bo:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case zo:return Math.floor((s+4)/5)*Math.floor((t+3)/4)*16;case ko:return Math.floor((s+4)/5)*Math.floor((t+4)/5)*16;case Ho:return Math.floor((s+5)/6)*Math.floor((t+4)/5)*16;case Go:return Math.floor((s+5)/6)*Math.floor((t+5)/6)*16;case Vo:return Math.floor((s+7)/8)*Math.floor((t+4)/5)*16;case Wo:return Math.floor((s+7)/8)*Math.floor((t+5)/6)*16;case Xo:return Math.floor((s+7)/8)*Math.floor((t+7)/8)*16;case qo:return Math.floor((s+9)/10)*Math.floor((t+4)/5)*16;case Yo:return Math.floor((s+9)/10)*Math.floor((t+5)/6)*16;case Zo:return Math.floor((s+9)/10)*Math.floor((t+7)/8)*16;case $o:return Math.floor((s+9)/10)*Math.floor((t+9)/10)*16;case Ko:return Math.floor((s+11)/12)*Math.floor((t+9)/10)*16;case Jo:return Math.floor((s+11)/12)*Math.floor((t+11)/12)*16;case jo:case Qo:case tl:return Math.ceil(s/4)*Math.ceil(t/4)*16;case el:case il:return Math.ceil(s/4)*Math.ceil(t/4)*8;case qr:case nl:return Math.ceil(s/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function Yf(s){switch(s){case vi:case bc:return{byteLength:1,components:1};case qs:case wc:case Yi:return{byteLength:2,components:1};case bo:case wo:return{byteLength:2,components:4};case qi:case So:case Ui:return{byteLength:4,components:1};case Ec:case Tc:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Bt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function gd(){let s=null,t=!1,e=null,i=null;function n(r,a){i=s.requestAnimationFrame(n),e(r,a)}return{start:function(){t!==!0&&e!==null&&s!==null&&(i=s.requestAnimationFrame(n),t=!0)},stop:function(){s!==null&&s.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){s=r}}}function $f(s){let t=new WeakMap;function e(l,c){let h=l.array,u=l.usage,d=h.byteLength,f=s.createBuffer();s.bindBuffer(c,f),s.bufferData(c,h,u),l.onUploadCallback();let p;if(h instanceof Float32Array)p=s.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)p=s.HALF_FLOAT;else if(h instanceof Uint16Array)p=s.UNSIGNED_SHORT;else if(h instanceof Int16Array)p=s.SHORT;else if(h instanceof Uint32Array)p=s.UNSIGNED_INT;else if(h instanceof Int32Array)p=s.INT;else if(h instanceof Int8Array)p=s.BYTE;else if(h instanceof Uint8Array)p=s.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)p=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:f,type:p,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:d}}function i(l,c,h){let u=c.array,d=c.updateRanges;if(s.bindBuffer(h,l),d.length===0)s.bufferSubData(h,0,u);else{d.sort(n);let f=0;for(let p=1;p<d.length;p++){let y=d[f],m=d[p];m.start<=y.start+y.count+1?y.count=Math.max(y.count,m.start+m.count-y.start):(++f,d[f]=m)}d.length=f+1;for(let p=0,y=d.length;p<y;p++){let m=d[p];s.bufferSubData(h,m.start*u.BYTES_PER_ELEMENT,u,m.start,m.count)}c.clearUpdateRanges()}c.onUploadCallback()}function n(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(s.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let u=t.get(l);(!u||u.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Kf=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Jf=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,jf=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Qf=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,tp=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,ep=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,ip=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,np=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,sp=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,rp=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,ap=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,op=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,lp=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,cp=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,hp=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,up=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,dp=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,fp=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,pp=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,mp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,gp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,xp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,yp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,_p=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,vp=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,Mp=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Sp=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,bp=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,wp=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Ep="gl_FragColor = linearToOutputTexel( gl_FragColor );",Tp=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Ap=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,Rp=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Cp=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,Pp=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Ip=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,Lp=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Dp=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Np=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Up=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Fp=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,Op=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Bp=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,zp=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,kp=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Hp=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Gp=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Vp=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Wp=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Xp=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,qp=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Yp=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Zp=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,$p=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Kp=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Jp=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,jp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Qp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,t0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,e0=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,i0=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,n0=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,s0=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,r0=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,a0=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,o0=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,l0=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,c0=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,h0=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,u0=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,d0=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,f0=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,p0=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,m0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,g0=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,x0=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,y0=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,_0=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,v0=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,M0=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,S0=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,b0=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,w0=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,E0=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,T0=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,A0=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,R0=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,C0=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,P0=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,I0=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,L0=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,D0=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,N0=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,U0=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,F0=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,O0=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,B0=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,z0=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,k0=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,H0=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,G0=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,V0=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,W0=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,X0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,q0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Y0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Z0=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,$0=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,K0=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,J0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,j0=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Q0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,tm=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,em=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,im=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,nm=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,sm=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,rm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,am=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,om=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,lm=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,cm=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,hm=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,um=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,dm=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,fm=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,pm=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,mm=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,gm=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,xm=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,ym=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,_m=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,vm=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Mm=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Sm=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,bm=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,wm=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Em=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Tm=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Am=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Rm=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,$t={alphahash_fragment:Kf,alphahash_pars_fragment:Jf,alphamap_fragment:jf,alphamap_pars_fragment:Qf,alphatest_fragment:tp,alphatest_pars_fragment:ep,aomap_fragment:ip,aomap_pars_fragment:np,batching_pars_vertex:sp,batching_vertex:rp,begin_vertex:ap,beginnormal_vertex:op,bsdfs:lp,iridescence_fragment:cp,bumpmap_pars_fragment:hp,clipping_planes_fragment:up,clipping_planes_pars_fragment:dp,clipping_planes_pars_vertex:fp,clipping_planes_vertex:pp,color_fragment:mp,color_pars_fragment:gp,color_pars_vertex:xp,color_vertex:yp,common:_p,defaultnormal_vertex:vp,displacementmap_pars_vertex:Mp,displacementmap_vertex:Sp,emissivemap_fragment:bp,emissivemap_pars_fragment:wp,colorspace_fragment:Ep,colorspace_pars_fragment:Tp,envmap_fragment:Ap,envmap_common_pars_fragment:Rp,envmap_pars_fragment:Cp,envmap_pars_vertex:Pp,envmap_physical_pars_fragment:Hp,envmap_vertex:Ip,fog_vertex:Lp,fog_pars_vertex:Dp,fog_fragment:Np,fog_pars_fragment:Up,gradientmap_pars_fragment:Fp,lightmap_pars_fragment:Op,lights_lambert_fragment:Bp,lights_lambert_pars_fragment:zp,lights_pars_begin:kp,lights_toon_fragment:Gp,lights_toon_pars_fragment:Vp,lights_phong_fragment:Wp,lights_phong_pars_fragment:Xp,lights_physical_fragment:qp,lights_physical_pars_fragment:Yp,lights_fragment_begin:Zp,lights_fragment_maps:$p,lights_fragment_end:Kp,lightprobes_pars_fragment:Jp,logdepthbuf_fragment:jp,logdepthbuf_pars_fragment:Qp,logdepthbuf_pars_vertex:t0,logdepthbuf_vertex:e0,map_fragment:i0,map_pars_fragment:n0,map_particle_fragment:s0,map_particle_pars_fragment:r0,metalnessmap_fragment:a0,metalnessmap_pars_fragment:o0,morphinstance_vertex:l0,morphcolor_vertex:c0,morphnormal_vertex:h0,morphtarget_pars_vertex:u0,morphtarget_vertex:d0,normal_fragment_begin:f0,normal_fragment_maps:p0,normal_pars_fragment:m0,normal_pars_vertex:g0,normal_vertex:x0,normalmap_pars_fragment:y0,clearcoat_normal_fragment_begin:_0,clearcoat_normal_fragment_maps:v0,clearcoat_pars_fragment:M0,iridescence_pars_fragment:S0,opaque_fragment:b0,packing:w0,premultiplied_alpha_fragment:E0,project_vertex:T0,dithering_fragment:A0,dithering_pars_fragment:R0,roughnessmap_fragment:C0,roughnessmap_pars_fragment:P0,shadowmap_pars_fragment:I0,shadowmap_pars_vertex:L0,shadowmap_vertex:D0,shadowmask_pars_fragment:N0,skinbase_vertex:U0,skinning_pars_vertex:F0,skinning_vertex:O0,skinnormal_vertex:B0,specularmap_fragment:z0,specularmap_pars_fragment:k0,tonemapping_fragment:H0,tonemapping_pars_fragment:G0,transmission_fragment:V0,transmission_pars_fragment:W0,uv_pars_fragment:X0,uv_pars_vertex:q0,uv_vertex:Y0,worldpos_vertex:Z0,background_vert:$0,background_frag:K0,backgroundCube_vert:J0,backgroundCube_frag:j0,cube_vert:Q0,cube_frag:tm,depth_vert:em,depth_frag:im,distance_vert:nm,distance_frag:sm,equirect_vert:rm,equirect_frag:am,linedashed_vert:om,linedashed_frag:lm,meshbasic_vert:cm,meshbasic_frag:hm,meshlambert_vert:um,meshlambert_frag:dm,meshmatcap_vert:fm,meshmatcap_frag:pm,meshnormal_vert:mm,meshnormal_frag:gm,meshphong_vert:xm,meshphong_frag:ym,meshphysical_vert:_m,meshphysical_frag:vm,meshtoon_vert:Mm,meshtoon_frag:Sm,points_vert:bm,points_frag:wm,shadow_vert:Em,shadow_frag:Tm,sprite_vert:Am,sprite_frag:Rm},Jr=class extends wi{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},n=[i,i,i,i,i,i];this.texture=new Rr(n),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},n=new Jt(5,5,5),r=new _i({name:"CubemapFromEquirect",uniforms:os(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:ti,blending:ns});r.uniforms.tEquirect.value=e;let a=new ot(n,r),o=e.minFilter;return e.minFilter===rs&&(e.minFilter=pi),new Ws(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,n=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,n);t.setRenderTarget(r)}},ol=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new Ws(1,10,null),this._boxMesh=new ot(new Jt(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let i;return t.mapping===_n||t.mapping===kn?(this._cubemapMaterial===null&&(this._cubemapMaterial=Ku(this._name)),i=this._cubemapMaterial,i.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=$u(this._name)),i=this._equirectMaterial),i.uniforms.envMap.value=t,this.render(e,0,i),e}render(t,e,i){let n=this._boxMesh,r=this._cubeCamera;n.material=i,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,n),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Ku(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=$u(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function ll(s,t,e){return new Jr(s,{minFilter:rs,generateMipmaps:t,type:Yi,colorSpace:gr,depthBuffer:e})}function $s(s,t,e){return new _i({name:s,uniforms:t,vertexShader:$t.cube_vert,fragmentShader:e,side:ti,blending:ns,depthTest:!1,depthWrite:!1})}function $u(s){return $s(s+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function Ku(s){return $s(s+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var Cm=256,Ju=256,Pm=512,$c=class{constructor(t){this._cubeMapGenerator=new ol(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,i=null){let n=e*9-1,r=(n<0?Math.max(n+1,0):Math.pow(2,n))/64,a=Math.min(Math.max(Zr(6/r),16),Cm),o=Math.min(2*a,Ju),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);i!==null&&i.width!==a&&(i.dispose(),i=null),i===null&&(i=ll(a,!1,!1),i.texture.minFilter=pi);let u=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=Im());let d=this._blurMaterial.uniforms;return d.envMap.value=u.texture,d.falloff.value=-.5/(h*h),d.level.value=Math.log2(u.width/o),d.sourceSize.value=o,d.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(i,0,this._blurMaterial),i}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,n=t.mapping===_n||t.mapping===kn?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(Zr(n),Ju),Pm);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=ll(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function Im(){return $s("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var bt={common:{diffuse:{value:new Ut(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Wt},alphaMap:{value:null},alphaMapTransform:{value:new Wt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Wt}},envmap:{envMap:{value:null},envMapRotation:{value:new Wt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Wt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Wt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Wt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Wt},normalScale:{value:new Ft(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Wt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Wt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Wt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Wt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ut(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new Ut(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Wt},alphaTest:{value:0},uvTransform:{value:new Wt}},sprite:{diffuse:{value:new Ut(16777215)},opacity:{value:1},center:{value:new Ft(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Wt},alphaMap:{value:null},alphaMapTransform:{value:new Wt},alphaTest:{value:0}}},cn={basic:{uniforms:ui([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.fog]),vertexShader:$t.meshbasic_vert,fragmentShader:$t.meshbasic_frag},lambert:{uniforms:ui([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,bt.lights,{emissive:{value:new Ut(0)},envMapIntensity:{value:1}}]),vertexShader:$t.meshlambert_vert,fragmentShader:$t.meshlambert_frag},phong:{uniforms:ui([bt.common,bt.specularmap,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,bt.lights,{emissive:{value:new Ut(0)},specular:{value:new Ut(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:$t.meshphong_vert,fragmentShader:$t.meshphong_frag},standard:{uniforms:ui([bt.common,bt.envmap,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.roughnessmap,bt.metalnessmap,bt.fog,bt.lights,{emissive:{value:new Ut(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:$t.meshphysical_vert,fragmentShader:$t.meshphysical_frag},toon:{uniforms:ui([bt.common,bt.aomap,bt.lightmap,bt.emissivemap,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.gradientmap,bt.fog,bt.lights,{emissive:{value:new Ut(0)}}]),vertexShader:$t.meshtoon_vert,fragmentShader:$t.meshtoon_frag},matcap:{uniforms:ui([bt.common,bt.bumpmap,bt.normalmap,bt.displacementmap,bt.fog,{matcap:{value:null}}]),vertexShader:$t.meshmatcap_vert,fragmentShader:$t.meshmatcap_frag},points:{uniforms:ui([bt.points,bt.fog]),vertexShader:$t.points_vert,fragmentShader:$t.points_frag},dashed:{uniforms:ui([bt.common,bt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:$t.linedashed_vert,fragmentShader:$t.linedashed_frag},depth:{uniforms:ui([bt.common,bt.displacementmap]),vertexShader:$t.depth_vert,fragmentShader:$t.depth_frag},normal:{uniforms:ui([bt.common,bt.bumpmap,bt.normalmap,bt.displacementmap,{opacity:{value:1}}]),vertexShader:$t.meshnormal_vert,fragmentShader:$t.meshnormal_frag},sprite:{uniforms:ui([bt.sprite,bt.fog]),vertexShader:$t.sprite_vert,fragmentShader:$t.sprite_frag},background:{uniforms:{uvTransform:{value:new Wt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:$t.background_vert,fragmentShader:$t.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Wt}},vertexShader:$t.backgroundCube_vert,fragmentShader:$t.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:$t.cube_vert,fragmentShader:$t.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:$t.equirect_vert,fragmentShader:$t.equirect_frag},distance:{uniforms:ui([bt.common,bt.displacementmap,{referencePosition:{value:new L},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:$t.distance_vert,fragmentShader:$t.distance_frag},shadow:{uniforms:ui([bt.lights,bt.fog,{color:{value:new Ut(0)},opacity:{value:1}}]),vertexShader:$t.shadow_vert,fragmentShader:$t.shadow_frag}};cn.physical={uniforms:ui([cn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Wt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Wt},clearcoatNormalScale:{value:new Ft(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Wt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Wt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Wt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Wt},sheen:{value:0},sheenColor:{value:new Ut(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Wt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Wt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Wt},transmissionSamplerSize:{value:new Ft},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Wt},attenuationDistance:{value:0},attenuationColor:{value:new Ut(0)},specularColor:{value:new Ut(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Wt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Wt},anisotropyVector:{value:new Ft},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Wt}}]),vertexShader:$t.meshphysical_vert,fragmentShader:$t.meshphysical_frag};var rl={r:0,b:0,g:0},Lm=new pe,xd=new Wt;xd.set(-1,0,0,0,1,0,0,0,1);function Dm(s,t,e,i,n,r){let a=new Ut(0),o=n===!0?0:1,l,c,h=null,u=0,d=null,f=new WeakMap,p=null;function y(T){let S=T.isScene===!0?T.background:null;if(S&&S.isTexture){let x=S.mapping;(x===_n||x===kn||x===zr||x===kr)&&T.backgroundBlurriness>0&&S.isPMREMTexture===!1?S=m(T):S=t.get(S)}return S}function m(T){let S=T.background,x=f.get(T);x===void 0&&(x={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){x.texture.removeEventListener("dispose",x.onTextureDispose),x.texture=null,x.renderTarget.dispose(),x.renderTarget=null}},f.set(T,x));let M=T.backgroundBlurriness;if(x.texture!==S||x.version!==S.pmremVersion||x.blurriness!==M){let I=S.image;if(!(I&&(S.isCubeTexture===!0?I.length===6&&I.includes(void 0)===!1:I.height>0)))return null;p===null&&(p=new $c(s)),x.renderTarget=p.fromTexture(S,M,x.renderTarget),x.texture!==S&&(x.texture!==null&&x.texture.removeEventListener("dispose",x.onTextureDispose),S.addEventListener("dispose",x.onTextureDispose),x.texture=S),x.version=S.pmremVersion,x.blurriness=M}return x.renderTarget.texture}function g(T){let S=!1,x=y(T);x===null?w(a,o):x&&x.isColor&&(w(x,1),S=!0);let M=s.xr.getEnvironmentBlendMode();M==="additive"?e.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(s.autoClear||S)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function _(T,S){let x=y(S);x&&x.isCubeTexture?(c===void 0&&(c=new ot(new Jt(1,1,1),new _i({name:"BackgroundCubeMaterial",uniforms:os(cn.backgroundCube.uniforms),vertexShader:cn.backgroundCube.vertexShader,fragmentShader:cn.backgroundCube.fragmentShader,side:ti,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,I,A){this.matrixWorld.copyPosition(A.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=x,c.material.uniforms.backgroundBlurriness.value=S.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Lm.makeRotationFromEuler(S.backgroundRotation)).transpose(),x.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(xd),c.material.toneMapped=ie.getTransfer(x.colorSpace)!==oe,(h!==x||u!==x.version||d!==s.toneMapping)&&(c.material.needsUpdate=!0,h=x,u=x.version,d=s.toneMapping),c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null)):x&&x.isTexture&&(l===void 0&&(l=new ot(new Be(2,2),new _i({name:"BackgroundMaterial",uniforms:os(cn.background.uniforms),vertexShader:cn.background.vertexShader,fragmentShader:cn.background.fragmentShader,side:Bn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=x,l.material.uniforms.backgroundIntensity.value=S.backgroundIntensity,l.material.toneMapped=ie.getTransfer(x.colorSpace)!==oe,x.matrixAutoUpdate===!0&&x.updateMatrix(),l.material.uniforms.uvTransform.value.copy(x.matrix),(h!==x||u!==x.version||d!==s.toneMapping)&&(l.material.needsUpdate=!0,h=x,u=x.version,d=s.toneMapping),l.layers.enableAll(),T.unshift(l,l.geometry,l.material,0,0,null))}function w(T,S){T.getRGB(rl,Bc(s)),e.buffers.color.setClear(rl.r,rl.g,rl.b,S,r)}function v(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),f=new WeakMap,p!==null&&(p.dispose(),p=null)}return{getClearColor:function(){return a},setClearColor:function(T,S=1){a.set(T),o=S,w(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(T){o=T,w(a,o)},render:g,addToRenderList:_,dispose:v}}function Nm(s,t){let e=s.getParameter(s.MAX_VERTEX_ATTRIBS),i={},n=d(null),r=n,a=!1;function o(U,O,N,k,q){let $=!1,X=u(U,k,N,O);r!==X&&(r=X,c(r.object)),$=f(U,k,N,q),$&&p(U,k,N,q),q!==null&&t.update(q,s.ELEMENT_ARRAY_BUFFER),($||a)&&(a=!1,v(U,O,N,k),q!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,t.get(q).buffer))}function l(){return s.createVertexArray()}function c(U){return s.bindVertexArray(U)}function h(U){return s.deleteVertexArray(U)}function u(U,O,N,k){let q=k.wireframe===!0,$=i[O.id];$===void 0&&($={},i[O.id]=$);let X=U.isInstancedMesh===!0?U.id:0,et=$[X];et===void 0&&(et={},$[X]=et);let Y=et[N.id];Y===void 0&&(Y={},et[N.id]=Y);let tt=Y[q];return tt===void 0&&(tt=d(l()),Y[q]=tt),tt}function d(U){let O=[],N=[],k=[];for(let q=0;q<e;q++)O[q]=0,N[q]=0,k[q]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:O,enabledAttributes:N,attributeDivisors:k,object:U,attributes:{},index:null}}function f(U,O,N,k){let q=r.attributes,$=O.attributes,X=0,et=N.getAttributes();for(let Y in et)if(et[Y].location>=0){let lt=q[Y],pt=$[Y];if(pt===void 0&&(Y==="instanceMatrix"&&U.instanceMatrix&&(pt=U.instanceMatrix),Y==="instanceColor"&&U.instanceColor&&(pt=U.instanceColor)),lt===void 0||lt.attribute!==pt||pt&&lt.data!==pt.data)return!0;X++}return r.attributesNum!==X||r.index!==k}function p(U,O,N,k){let q={},$=O.attributes,X=0,et=N.getAttributes();for(let Y in et)if(et[Y].location>=0){let lt=$[Y];lt===void 0&&(Y==="instanceMatrix"&&U.instanceMatrix&&(lt=U.instanceMatrix),Y==="instanceColor"&&U.instanceColor&&(lt=U.instanceColor));let pt={};pt.attribute=lt,lt&&lt.data&&(pt.data=lt.data),q[Y]=pt,X++}r.attributes=q,r.attributesNum=X,r.index=k}function y(){let U=r.newAttributes;for(let O=0,N=U.length;O<N;O++)U[O]=0}function m(U){g(U,0)}function g(U,O){let N=r.newAttributes,k=r.enabledAttributes,q=r.attributeDivisors;N[U]=1,k[U]===0&&(s.enableVertexAttribArray(U),k[U]=1),q[U]!==O&&(s.vertexAttribDivisor(U,O),q[U]=O)}function _(){let U=r.newAttributes,O=r.enabledAttributes;for(let N=0,k=O.length;N<k;N++)O[N]!==U[N]&&(s.disableVertexAttribArray(N),O[N]=0)}function w(U,O,N,k,q,$,X){X===!0?s.vertexAttribIPointer(U,O,N,q,$):s.vertexAttribPointer(U,O,N,k,q,$)}function v(U,O,N,k){y();let q=k.attributes,$=N.getAttributes(),X=O.defaultAttributeValues;for(let et in $){let Y=$[et];if(Y.location>=0){let tt=q[et];if(tt===void 0&&(et==="instanceMatrix"&&U.instanceMatrix&&(tt=U.instanceMatrix),et==="instanceColor"&&U.instanceColor&&(tt=U.instanceColor)),tt!==void 0){let lt=tt.normalized,pt=tt.itemSize,Gt=t.get(tt);if(Gt===void 0)continue;let K=Gt.buffer,ht=Gt.type,mt=Gt.bytesPerElement,R=ht===s.INT||ht===s.UNSIGNED_INT||tt.gpuType===So;if(tt.isInterleavedBufferAttribute){let C=tt.data,W=C.isInterleavedBuffer===!0?C.stride:C.itemSize,At=tt.offset;if(C.isInstancedInterleavedBuffer||C.isInstancedBufferAttribute){for(let ct=0;ct<Y.locationSize;ct++)g(Y.location+ct,C.meshPerAttribute);U.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=C.meshPerAttribute*C.count)}else for(let ct=0;ct<Y.locationSize;ct++)m(Y.location+ct);s.bindBuffer(s.ARRAY_BUFFER,K);for(let ct=0;ct<Y.locationSize;ct++)w(Y.location+ct,pt/Y.locationSize,ht,lt,W*mt,(At+pt/Y.locationSize*ct)*mt,R)}else{if(tt.isInstancedBufferAttribute){for(let C=0;C<Y.locationSize;C++)g(Y.location+C,tt.meshPerAttribute);U.isInstancedMesh!==!0&&k._maxInstanceCount===void 0&&(k._maxInstanceCount=tt.meshPerAttribute*tt.count)}else for(let C=0;C<Y.locationSize;C++)m(Y.location+C);s.bindBuffer(s.ARRAY_BUFFER,K);for(let C=0;C<Y.locationSize;C++)w(Y.location+C,pt/Y.locationSize,ht,lt,pt*mt,pt/Y.locationSize*C*mt,R)}}else if(X!==void 0){let lt=X[et];if(lt!==void 0)switch(lt.length){case 2:s.vertexAttrib2fv(Y.location,lt);break;case 3:s.vertexAttrib3fv(Y.location,lt);break;case 4:s.vertexAttrib4fv(Y.location,lt);break;default:s.vertexAttrib1fv(Y.location,lt)}}}}_()}function T(){I();for(let U in i){let O=i[U];for(let N in O){let k=O[N];for(let q in k){let $=k[q];for(let X in $)h($[X].object),delete $[X];delete k[q]}}delete i[U]}}function S(U){if(i[U.id]===void 0)return;let O=i[U.id];for(let N in O){let k=O[N];for(let q in k){let $=k[q];for(let X in $)h($[X].object),delete $[X];delete k[q]}}delete i[U.id]}function x(U){for(let O in i){let N=i[O];for(let k in N){let q=N[k];if(q[U.id]===void 0)continue;let $=q[U.id];for(let X in $)h($[X].object),delete $[X];delete q[U.id]}}}function M(U){for(let O in i){let N=i[O],k=U.isInstancedMesh===!0?U.id:0,q=N[k];if(q!==void 0){for(let $ in q){let X=q[$];for(let et in X)h(X[et].object),delete X[et];delete q[$]}delete N[k],Object.keys(N).length===0&&delete i[O]}}}function I(){A(),a=!0,r!==n&&(r=n,c(r.object))}function A(){n.geometry=null,n.program=null,n.wireframe=!1}return{setup:o,reset:I,resetDefaultState:A,dispose:T,releaseStatesOfGeometry:S,releaseStatesOfObject:M,releaseStatesOfProgram:x,initAttributes:y,enableAttribute:m,disableUnusedAttributes:_}}function Um(s,t,e){let i;function n(l){i=l}function r(l,c){s.drawArrays(i,l,c),e.update(c,i,1)}function a(l,c,h){h!==0&&(s.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let d=0;for(let f=0;f<h;f++)d+=c[f];e.update(d,i,1)}this.setMode=n,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function Fm(s,t,e,i){let n;function r(){if(n!==void 0)return n;if(t.has("EXT_texture_filter_anisotropic")===!0){let x=t.get("EXT_texture_filter_anisotropic");n=s.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n}function a(x){return!(x!==Zi&&i.convert(x)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(x){let M=x===Yi&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(x!==vi&&x!==Ui&&!M&&i.convert(x)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE))}function l(x){if(x==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";x="mediump"}return x==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Bt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),d=e.logarithmicDepthBuffer===!0&&u===!1;e.reversedDepthBuffer===!0&&u===!1&&Bt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&u===!0&&Bt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),p=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),y=s.getParameter(s.MAX_TEXTURE_SIZE),m=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),g=s.getParameter(s.MAX_VERTEX_ATTRIBS),_=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),w=s.getParameter(s.MAX_VARYING_VECTORS),v=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),T=s.getParameter(s.MAX_SAMPLES),S=s.getParameter(s.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:u,maxTextures:f,maxVertexTextures:p,maxTextureSize:y,maxCubemapSize:m,maxAttributes:g,maxVertexUniforms:_,maxVaryings:w,maxFragmentUniforms:v,maxSamples:T,samples:S}}function Om(s){let t=this,e=null,i=0,n=!1,r=!1,a=new Wi,o=new Wt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,d){let f=u.length!==0||d||i!==0||n;return n=d,i=u.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,d){e=h(u,d,0)},this.setState=function(u,d,f){let p=u.clippingPlanes,y=u.clipIntersection,m=u.clipShadows,g=s.get(u);if(!n||p===null||p.length===0||r&&!m)r?h(null):c();else{let _=r?0:i,w=_*4,v=g.clippingState||null;l.value=v,v=h(p,d,w,f);for(let T=0;T!==w;++T)v[T]=e[T];g.clippingState=v,this.numIntersection=y?this.numPlanes:0,this.numPlanes+=_}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(u,d,f,p){let y=u!==null?u.length:0,m=null;if(y!==0){if(m=l.value,p!==!0||m===null){let g=f+y*4,_=d.matrixWorldInverse;o.getNormalMatrix(_),(m===null||m.length<g)&&(m=new Float32Array(g));for(let w=0,v=f;w!==y;++w,v+=4)a.copy(u[w]).applyMatrix4(_,o),a.normal.toArray(m,v),m[v+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=y,t.numIntersection=0,m}}var ju=256,Bm=3,zm=20,yd=256,_d=16,km=3,Hm=new L,Gm=new Ut,cl=class s{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new ol(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,n=100,r={}){let{size:a=256,position:o=Hm}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,d=l.autoClearColor,f=l.autoClearDepth,p=l.autoClearStencil,y=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,y===null&&(t.background=l.getClearColor(Gm));let m=new Ws(i,n,h);return m.position.copy(o),m.update(l,t),l.autoClear=u,l.autoClearColor=d,l.autoClearDepth=f,l.autoClearStencil=p,t.background=y,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(ju,Zr(t))}_fromTexture(t,e){t.mapping===_n||t.mapping===kn?this._setSize(t.image.length===0?ju:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let i=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(i),i}_allocateTarget(){let t=this._cubeSize,e=ll(t,!1,!1),i=Math.log2(t)-Bm;for(let n=0;n<=i;n++)e.texture.mipmaps.push({width:t>>n,height:t>>n});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=ll(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=Vm(),this._integrationMaterial=Wm());let e=this._cubeSize,i=t.texture.mipmaps.length-1,n=this._ggxMaterial.uniforms;n.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/_d);for(let a=0;a<=i;a++){let o=s.lodToRoughness(a,i);if(a>i-km)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(yd*Math.pow(o,4)))+.5:0;n.roughness.value=o,n.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=Xm());let i=this._blurMaterial,n=i.uniforms,r=this._sourceTarget;n.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,n.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,i),n.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,i)}};function Vm(){return $s("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${yd}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Wm(){return $s("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:_d}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function Xm(){return $s("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${zm}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function qm(s){let t=new WeakMap,e=new WeakMap,i=null;function n(d,f=!1){return d==null?null:f?a(d):r(d)}function r(d){if(d&&d.isTexture){let f=d.mapping;if(f===zr||f===kr)if(t.has(d)){let p=t.get(d).texture;return o(p,d.mapping)}else{let p=d.image;if(p&&p.height>0){let y=new Jr(p.height);return y.fromEquirectangularTexture(s,d),t.set(d,y),d.addEventListener("dispose",c),o(y.texture,d.mapping)}else return null}}return d}function a(d){if(d&&d.isTexture&&d.isPMREMTexture!==!0){let f=d.mapping,p=f===zr||f===kr,y=f===_n||f===kn;if(p||y){let m=e.get(d),g=m!==void 0?m.texture.pmremVersion:0;if(d.isRenderTargetTexture&&d.pmremVersion!==g)return i===null&&(i=new cl(s)),m=p?i.fromEquirectangular(d,m):i.fromCubemap(d,m),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),m.texture;if(m!==void 0)return m.texture;{let _=d.image;return p&&_&&_.height>0||y&&_&&l(_)?(i===null&&(i=new cl(s)),m=p?i.fromEquirectangular(d):i.fromCubemap(d),m.texture.pmremVersion=d.pmremVersion,e.set(d,m),d.addEventListener("dispose",h),m.texture):null}}}return d}function o(d,f){return f===zr?d.mapping=_n:f===kr&&(d.mapping=kn),d}function l(d){let f=0,p=6;for(let y=0;y<p;y++)d[y]!==void 0&&f++;return f===p}function c(d){let f=d.target;f.removeEventListener("dispose",c);let p=t.get(f);p!==void 0&&(t.delete(f),p.dispose())}function h(d){let f=d.target;f.removeEventListener("dispose",h);let p=e.get(f);p!==void 0&&(e.delete(f),p.dispose())}function u(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:n,dispose:u}}function Ym(s){let t={};function e(i){if(t[i]!==void 0)return t[i];let n=s.getExtension(i);return t[i]=n,n}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let n=e(i);return n===null&&nn("WebGLRenderer: "+i+" extension not supported."),n}}}function Zm(s,t,e,i){let n={},r=new WeakMap,a=new FinalizationRegistry(p=>delete n[p]);function o(p){l(p.target)}function l(p){p.index!==null&&t.remove(p.index);for(let m in p.attributes)t.remove(p.attributes[m]);p.removeEventListener("dispose",o),delete n[p.id],a.unregister(p);let y=r.get(p);y&&(t.remove(y),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,e.memory.geometries--}function c(p,y){return n[y.id]!==void 0||(y.addEventListener("dispose",o),n[y.id]=new WeakRef(y),a.register(y,y.id,y),e.memory.geometries++),y}function h(p){let y=p.attributes;for(let m in y)t.update(y[m],s.ARRAY_BUFFER)}function u(p){let y=p.index,m=p.attributes.position,g=0;if(m===void 0)return;let _=y!==null?y.count:m.count-1,w=m.count>=65535?Er:wr,v=new w(Math.ceil(_/3)*6,1),T=v.array;if(y!==null){let x=y.array;g=y.version;for(let M=0,I=0;M<_;M+=3){let A=x[M+0],U=x[M+1],O=x[M+2];T[I++]=A,T[I++]=U,T[I++]=U,T[I++]=O,T[I++]=O,T[I++]=A}}else{g=m.version;for(let x=0,M=0;x<_;x+=3){let I=x+0,A=x+1,U=x+2;T[M++]=I,T[M++]=A,T[M++]=A,T[M++]=U,T[M++]=U,T[M++]=I}}v.version=g;let S=r.get(p);S&&t.remove(S),r.set(p,v)}function d(p){let y=r.get(p);if(y){let m=p.index;m!==null&&y.version<m.version&&u(p)}else u(p);return r.get(p)}function f(){for(let p in n){let y=n[p].deref();y!==void 0&&l(y)}}return{get:c,update:h,getWireframeAttribute:d,dispose:f}}function $m(s,t,e){let i;function n(u){i=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,d){s.drawElements(i,d,r,u*a),e.update(d,i,1)}function c(u,d,f){f!==0&&(s.drawElementsInstanced(i,d,r,u*a,f),e.update(d,i,f))}function h(u,d,f){if(f===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,d,0,r,u,0,f);let y=0;for(let m=0;m<f;m++)y+=d[m];e.update(y,i,1)}this.setMode=n,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function Km(s){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(e.calls++,a){case s.TRIANGLES:e.triangles+=o*(r/3);break;case s.LINES:e.lines+=o*(r/2);break;case s.LINE_STRIP:e.lines+=o*(r-1);break;case s.LINE_LOOP:e.lines+=o*r;break;case s.POINTS:e.points+=o*r;break;default:Ot("WebGLInfo: Unknown draw mode:",a);break}}function n(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:n,update:i}}function Jm(s,t,e){let i=new WeakMap,n=new xe;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,d=i.get(o);if(d===void 0||d.count!==u){let I=function(){x.dispose(),i.delete(o),o.removeEventListener("dispose",I)};d!==void 0&&d.texture.dispose();let f=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,y=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],g=o.morphAttributes.normal||[],_=o.morphAttributes.color||[],w=0;f===!0&&(w=1),p===!0&&(w=2),y===!0&&(w=3);let v=o.attributes.position.count*w,T=1;v>t.maxTextureSize&&(T=Math.ceil(v/t.maxTextureSize),v=t.maxTextureSize);let S=new Float32Array(v*T*4*u),x=new vr(S,v,T,u);x.type=Ui,x.needsUpdate=!0;let M=w*4;for(let A=0;A<u;A++){let U=m[A],O=g[A],N=_[A],k=v*T*4*A;for(let q=0;q<U.count;q++){let $=q*M;f===!0&&(n.fromBufferAttribute(U,q),S[k+$+0]=n.x,S[k+$+1]=n.y,S[k+$+2]=n.z,S[k+$+3]=0),p===!0&&(n.fromBufferAttribute(O,q),S[k+$+4]=n.x,S[k+$+5]=n.y,S[k+$+6]=n.z,S[k+$+7]=0),y===!0&&(n.fromBufferAttribute(N,q),S[k+$+8]=n.x,S[k+$+9]=n.y,S[k+$+10]=n.z,S[k+$+11]=N.itemSize===4?n.w:1)}}d={count:u,texture:x,size:new Ft(v,T)},i.set(o,d),o.addEventListener("dispose",I)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",a.morphTexture,e);else{let f=0;for(let y=0;y<c.length;y++)f+=c[y];let p=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(s,"morphTargetBaseInfluence",p),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",d.texture,e),l.getUniforms().setValue(s,"morphTargetsTextureSize",d.size)}return{update:r}}function jm(s,t,e,i,n){let r=new WeakMap;function a(c){let h=n.render.frame,u=c.geometry,d=t.get(c,u);if(r.get(d)!==h&&(t.update(d),r.set(d,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,s.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return d}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var Qm={[mc]:"LINEAR_TONE_MAPPING",[gc]:"REINHARD_TONE_MAPPING",[xc]:"CINEON_TONE_MAPPING",[Br]:"ACES_FILMIC_TONE_MAPPING",[_c]:"AGX_TONE_MAPPING",[vc]:"NEUTRAL_TONE_MAPPING",[yc]:"CUSTOM_TONE_MAPPING"};function tg(s,t,e,i,n,r){let a=new wi(t,e,{type:s,depthBuffer:n,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Ie;h.setAttribute("position",new ue([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new ue([0,2,0,0,2,0],2));let u=new so({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),d=new ot(h,u),f=new Or(-1,1,1,-1,0,1),p=null,y=null,m=!1,g,_=null,w=[],v=!1,T=performance.now();this.setSize=function(S,x){a.setSize(S,x),o!==null&&o.setSize(S,x),l!==null&&l.setSize(S,x);for(let M=0;M<w.length;M++){let I=w[M];I.setSize&&I.setSize(S,x)}},this.setEffects=function(S){w=S,v=w.length>0&&w[0].isRenderPass===!0;let x=a.width,M=a.height;w.length>0&&o===null&&(o=new wi(x,M,{type:Yi,depthBuffer:!1,stencilBuffer:!1}),l=new wi(x,M,{type:Yi,depthBuffer:!1,stencilBuffer:!1}));let I=n===!0&&w.some(A=>A.needsDepthTexture===!0);I!==(a.depthTexture!==null)&&(I===!0&&c===null&&(c=new yn(x,M),r===!0&&(c.format=on,c.type=as)),a.dispose(),a.depthTexture=I?c:null,a.resolveDepthBuffer=I,a.storeMultisampledDepthBuffer=I);for(let A=0;A<w.length;A++){let U=w[A];U.setSize&&U.setSize(x,M),I&&U.needsDepthTexture===!0&&U.setDepthTexture&&U.setDepthTexture(c)}},this.begin=function(S,x){if(m||S.toneMapping===an&&w.length===0)return!1;if(_=x,x!==null){let M=x.width,I=x.height;(a.width!==M||a.height!==I)&&this.setSize(M,I)}return v===!1&&S.setRenderTarget(a),g=S.toneMapping,S.toneMapping=an,!0},this.hasRenderPass=function(){return v},this.end=function(S){S.toneMapping=g,m=!0;let x=performance.now(),M=(x-T)/1e3;T=x;let I=a,A=o;for(let U=0;U<w.length;U++){let O=w[U];O.enabled!==!1&&(O.render(S,A,I,M),O.needsSwap!==!1&&(I=A,A=A===o?l:o))}if(p!==S.outputColorSpace||y!==S.toneMapping){p=S.outputColorSpace,y=S.toneMapping,u.defines={},ie.getTransfer(p)===oe&&(u.defines.SRGB_TRANSFER="");let U=Qm[y];U&&(u.defines[U]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=I.texture,S.setRenderTarget(_),S.render(d,f),_=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),u.dispose()}}var vd=new mi,Md=new yn(1,1),Sd=new Pr(1),bd=new vr,wd=new Ka,Ed=new Rr,Qu=[],td=[],ed=new Float32Array(16),id=new Float32Array(9),nd=new Float32Array(4);function Ks(s,t,e){let i=s[0];if(i<=0||i>0)return s;let n=t*e,r=Qu[n];if(r===void 0&&(r=new Float32Array(n),Qu[n]=r),t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,s[a].toArray(r,o)}return r}function Xe(s,t){if(s.length!==t.length)return!1;for(let e=0,i=s.length;e<i;e++)if(s[e]!==t[e])return!1;return!0}function qe(s,t){for(let e=0,i=t.length;e<i;e++)s[e]=t[e]}function ul(s,t){let e=td[t];e===void 0&&(e=new Int32Array(t),td[t]=e);for(let i=0;i!==t;++i)e[i]=s.allocateTextureUnit();return e}function eg(s,t){let e=this.cache;e[0]!==t&&(s.uniform1f(this.addr,t),e[0]=t)}function ig(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Xe(e,t))return;s.uniform2fv(this.addr,t),qe(e,t)}}function ng(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(s.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Xe(e,t))return;s.uniform3fv(this.addr,t),qe(e,t)}}function sg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Xe(e,t))return;s.uniform4fv(this.addr,t),qe(e,t)}}function rg(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(Xe(e,t))return;s.uniformMatrix2fv(this.addr,!1,t),qe(e,t)}else{if(Xe(e,i))return;nd.set(i),s.uniformMatrix2fv(this.addr,!1,nd),qe(e,i)}}function ag(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(Xe(e,t))return;s.uniformMatrix3fv(this.addr,!1,t),qe(e,t)}else{if(Xe(e,i))return;id.set(i),s.uniformMatrix3fv(this.addr,!1,id),qe(e,i)}}function og(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(Xe(e,t))return;s.uniformMatrix4fv(this.addr,!1,t),qe(e,t)}else{if(Xe(e,i))return;ed.set(i),s.uniformMatrix4fv(this.addr,!1,ed),qe(e,i)}}function lg(s,t){let e=this.cache;t=Number(t),e[0]!==t&&(s.uniform1i(this.addr,t),e[0]=t)}function cg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Xe(e,t))return;s.uniform2iv(this.addr,t),qe(e,t)}}function hg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Xe(e,t))return;s.uniform3iv(this.addr,t),qe(e,t)}}function ug(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Xe(e,t))return;s.uniform4iv(this.addr,t),qe(e,t)}}function dg(s,t){let e=this.cache;e[0]!==t&&(s.uniform1ui(this.addr,t),e[0]=t)}function fg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Xe(e,t))return;s.uniform2uiv(this.addr,t),qe(e,t)}}function pg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Xe(e,t))return;s.uniform3uiv(this.addr,t),qe(e,t)}}function mg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Xe(e,t))return;s.uniform4uiv(this.addr,t),qe(e,t)}}function dl(s){return s.version===0&&(s.compareFunction=Lc,s.needsUpdate=!0),s}function gg(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_2D_SHADOW?r=dl(Md):r=vd,e.setTexture2D(t||r,n)}function xg(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture3D(t||wd,n)}function yg(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_CUBE_SHADOW?r=dl(Sd):r=Ed,e.setTextureCube(t||r,n)}function _g(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture2DArray(t||bd,n)}function vg(s){switch(s){case 5126:return eg;case 35664:return ig;case 35665:return ng;case 35666:return sg;case 35674:return rg;case 35675:return ag;case 35676:return og;case 5124:case 35670:return lg;case 35667:case 35671:return cg;case 35668:case 35672:return hg;case 35669:case 35673:return ug;case 5125:return dg;case 36294:return fg;case 36295:return pg;case 36296:return mg;case 35678:case 36198:case 36298:case 36306:case 35682:return gg;case 35679:case 36299:case 36307:return xg;case 35680:case 36300:case 36308:case 36293:return yg;case 36289:case 36303:case 36311:case 36292:return _g}}function Mg(s,t){s.uniform1fv(this.addr,t)}function Sg(s,t){let e=Ks(t,this.size,2);s.uniform2fv(this.addr,e)}function bg(s,t){let e=Ks(t,this.size,3);s.uniform3fv(this.addr,e)}function wg(s,t){let e=Ks(t,this.size,4);s.uniform4fv(this.addr,e)}function Eg(s,t){let e=Ks(t,this.size,4);s.uniformMatrix2fv(this.addr,!1,e)}function Tg(s,t){let e=Ks(t,this.size,9);s.uniformMatrix3fv(this.addr,!1,e)}function Ag(s,t){let e=Ks(t,this.size,16);s.uniformMatrix4fv(this.addr,!1,e)}function Rg(s,t){s.uniform1iv(this.addr,t)}function Cg(s,t){s.uniform2iv(this.addr,t)}function Pg(s,t){s.uniform3iv(this.addr,t)}function Ig(s,t){s.uniform4iv(this.addr,t)}function Lg(s,t){s.uniform1uiv(this.addr,t)}function Dg(s,t){s.uniform2uiv(this.addr,t)}function Ng(s,t){s.uniform3uiv(this.addr,t)}function Ug(s,t){s.uniform4uiv(this.addr,t)}function Fg(s,t,e){let i=this.cache,n=t.length,r=ul(e,n);Xe(i,r)||(s.uniform1iv(this.addr,r),qe(i,r));let a;this.type===s.SAMPLER_2D_SHADOW?a=dl(Md):a=vd;for(let o=0;o!==n;++o)e.setTexture2D(t[o]||a,r[o])}function Og(s,t,e){let i=this.cache,n=t.length,r=ul(e,n);Xe(i,r)||(s.uniform1iv(this.addr,r),qe(i,r));for(let a=0;a!==n;++a)e.setTexture3D(t[a]||wd,r[a])}function Bg(s,t,e){let i=this.cache,n=t.length,r=ul(e,n);Xe(i,r)||(s.uniform1iv(this.addr,r),qe(i,r));let a;this.type===s.SAMPLER_CUBE_SHADOW?a=dl(Sd):a=Ed;for(let o=0;o!==n;++o)e.setTextureCube(t[o]||a,r[o])}function zg(s,t,e){let i=this.cache,n=t.length,r=ul(e,n);Xe(i,r)||(s.uniform1iv(this.addr,r),qe(i,r));for(let a=0;a!==n;++a)e.setTexture2DArray(t[a]||bd,r[a])}function kg(s){switch(s){case 5126:return Mg;case 35664:return Sg;case 35665:return bg;case 35666:return wg;case 35674:return Eg;case 35675:return Tg;case 35676:return Ag;case 5124:case 35670:return Rg;case 35667:case 35671:return Cg;case 35668:case 35672:return Pg;case 35669:case 35673:return Ig;case 5125:return Lg;case 36294:return Dg;case 36295:return Ng;case 36296:return Ug;case 35678:case 36198:case 36298:case 36306:case 35682:return Fg;case 35679:case 36299:case 36307:return Og;case 35680:case 36300:case 36308:case 36293:return Bg;case 36289:case 36303:case 36311:case 36292:return zg}}var Kc=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=vg(e.type)}},Jc=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=kg(e.type)}},jc=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let n=this.seq;for(let r=0,a=n.length;r!==a;++r){let o=n[r];o.setValue(t,e[o.id],i)}}},Yc=/(\w+)(\])?(\[|\.)?/g;function sd(s,t){s.seq.push(t),s.map[t.id]=t}function Hg(s,t,e){let i=s.name,n=i.length;for(Yc.lastIndex=0;;){let r=Yc.exec(i),a=Yc.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===n){sd(e,c===void 0?new Kc(o,s,t):new Jc(o,s,t));break}else{let u=e.map[o];u===void 0&&(u=new jc(o),sd(e,u)),e=u}}}var Zs=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);Hg(o,l,this)}let n=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?n.push(a):r.push(a);n.length>0&&(this.seq=n.concat(r))}setValue(t,e,i,n){let r=this.map[e];r!==void 0&&r.setValue(t,i,n)}setOptional(t,e,i){let n=e[i];n!==void 0&&this.setValue(t,i,n)}static upload(t,e,i,n){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,n)}}static seqWithValue(t,e){let i=[];for(let n=0,r=t.length;n!==r;++n){let a=t[n];a.id in e&&i.push(a)}return i}};function rd(s,t,e){let i=s.createShader(t);return s.shaderSource(i,e),s.compileShader(i),i}var Gg=37297,Vg=0;function Wg(s,t){let e=s.split(`
`),i=[],n=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=n;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return i.join(`
`)}var ad=new Wt;function Xg(s){ie._getMatrix(ad,ie.workingColorSpace,s);let t=`mat3( ${ad.elements.map(e=>e.toFixed(4))} )`;switch(ie.getTransfer(s)){case xr:return[t,"LinearTransferOETF"];case oe:return[t,"sRGBTransferOETF"];default:return Bt("WebGLProgram: Unsupported color space: ",s),[t,"LinearTransferOETF"]}}function od(s,t,e){let i=s.getShaderParameter(t,s.COMPILE_STATUS),r=(s.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+Wg(s.getShaderSource(t),o)}else return r}function qg(s,t){let e=Xg(t);return[`vec4 ${s}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Yg={[mc]:"Linear",[gc]:"Reinhard",[xc]:"Cineon",[Br]:"ACESFilmic",[_c]:"AgX",[vc]:"Neutral",[yc]:"Custom"};function Zg(s,t){let e=Yg[t];return e===void 0?(Bt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+s+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+s+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var al=new L;function $g(){ie.getLuminanceCoefficients(al);let s=al.x.toFixed(4),t=al.y.toFixed(4),e=al.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Kg(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Kr).join(`
`)}function Jg(s){let t=[];for(let e in s){let i=s[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function jg(s,t){let e={},i=s.getProgramParameter(t,s.ACTIVE_ATTRIBUTES);for(let n=0;n<i;n++){let r=s.getActiveAttrib(t,n),a=r.name,o=1;r.type===s.FLOAT_MAT2&&(o=2),r.type===s.FLOAT_MAT3&&(o=3),r.type===s.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:s.getAttribLocation(t,a),locationSize:o}}return e}function Kr(s){return s!==""}function ld(s,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return s.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function cd(s,t){return s.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var Qg=/^[ \t]*#include +<([\w\d./]+)>/gm;function Qc(s){return s.replace(Qg,tx)}function tx(s,t){let e=$t[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return Qc(e)}var ex=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function hd(s){return s.replace(ex,ix)}function ix(s,t,e,i){let n="";for(let r=parseInt(t);r<parseInt(e);r++)n+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return n}function ud(s){let t=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?t+=`
#define HIGH_PRECISION`:s.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var nx={[is]:"SHADOWMAP_TYPE_PCF",[Xs]:"SHADOWMAP_TYPE_VSM"};function sx(s){return nx[s.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var rx={[kn]:"ENVMAP_MODE_REFRACTION"};function ax(s){return s.envMap===!1?"ENVMAP_MODE_REFLECTION":rx[s.envMapMode]||"ENVMAP_MODE_REFLECTION"}var ox={[vo]:"ENVMAP_BLENDING_MULTIPLY",[Cu]:"ENVMAP_BLENDING_MIX",[Pu]:"ENVMAP_BLENDING_ADD"};function lx(s){return s.envMap===!1?"ENVMAP_BLENDING_NONE":ox[s.combine]||"ENVMAP_BLENDING_NONE"}function cx(s,t,e,i){let n=s.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=sx(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=ax(e),u=lx(e),d=Kg(e),f=Jg(r),p=n.createProgram(),y,m,g=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(y=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Kr).join(`
`),y.length>0&&(y+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Kr).join(`
`),m.length>0&&(m+=`
`)):(y=[ud(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Kr).join(`
`),m=[ud(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==an?"#define TONE_MAPPING":"",e.toneMapping!==an?$t.tonemapping_pars_fragment:"",e.toneMapping!==an?Zg("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",$t.colorspace_pars_fragment,qg("linearToOutputTexel",e.outputColorSpace),$g(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Kr).join(`
`)),a=Qc(a),a=ld(a,e),a=cd(a,e),o=Qc(o),o=ld(o,e),o=cd(o,e),a=hd(a),o=hd(o),e.isRawShaderMaterial!==!0&&(g=`#version 300 es
`,y=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+y,m=["#define varying in",e.glslVersion===Nc?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Nc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let _=g+y+a,w=g+m+o,v=rd(n,n.VERTEX_SHADER,_),T=rd(n,n.FRAGMENT_SHADER,w);n.attachShader(p,v),n.attachShader(p,T),e.index0AttributeName!==void 0?n.bindAttribLocation(p,0,e.index0AttributeName):e.hasPositionAttribute===!0&&n.bindAttribLocation(p,0,"position"),n.linkProgram(p);function S(A){if(s.debug.checkShaderErrors){let U=n.getProgramInfoLog(p)||"",O=n.getShaderInfoLog(v)||"",N=n.getShaderInfoLog(T)||"",k=U.trim(),q=O.trim(),$=N.trim(),X=!0,et=!0;if(n.getProgramParameter(p,n.LINK_STATUS)===!1)if(X=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(n,p,v,T);else{let Y=od(n,v,"vertex"),tt=od(n,T,"fragment");Ot("WebGLProgram: Shader Error "+n.getError()+" - VALIDATE_STATUS "+n.getProgramParameter(p,n.VALIDATE_STATUS)+`

Material Name: `+A.name+`
Material Type: `+A.type+`

Program Info Log: `+k+`
`+Y+`
`+tt)}else k!==""?Bt("WebGLProgram: Program Info Log:",k):(q===""||$==="")&&(et=!1);et&&(A.diagnostics={runnable:X,programLog:k,vertexShader:{log:q,prefix:y},fragmentShader:{log:$,prefix:m}})}n.deleteShader(v),n.deleteShader(T),x=new Zs(n,p),M=jg(n,p)}let x;this.getUniforms=function(){return x===void 0&&S(this),x};let M;this.getAttributes=function(){return M===void 0&&S(this),M};let I=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=n.getProgramParameter(p,Gg)),I},this.destroy=function(){i.releaseStatesOfProgram(this),n.deleteProgram(p),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Vg++,this.cacheKey=t,this.usedTimes=1,this.program=p,this.vertexShader=v,this.fragmentShader=T,this}var hx=0,th=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let n=this._getShaderCacheForMaterial(t);return n.has(e)===!1&&(n.add(e),e.usedTimes++),n.has(i)===!1&&(n.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new eh(t),e.set(t,i)),i}},eh=class{constructor(t){this.id=hx++,this.code=t,this.usedTimes=0}};function ux(s){return s===Hn||s===Xr||s===qr}function dx(s,t,e,i,n,r){let a=new Mr,o=new th,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(x){return l.add(x),x===0?"uv":`uv${x}`}function p(x,M,I,A,U,O){let N=A.fog,k=U.geometry,q=x.isMeshStandardMaterial||x.isMeshLambertMaterial||x.isMeshPhongMaterial?A.environment:null,$=x.isMeshStandardMaterial||x.isMeshLambertMaterial&&!x.envMap||x.isMeshPhongMaterial&&!x.envMap,X=t.get(x.envMap||q,$),et=d[x.type],Y=i.precision;x.precision!==null&&(Y=i.getMaxPrecision(x.precision),Y!==x.precision&&Bt("WebGLProgram.getParameters:",x.precision,"not supported, using",Y,"instead."));let tt=k.morphAttributes.position||k.morphAttributes.normal||k.morphAttributes.color,lt=tt!==void 0?tt.length:0,pt=0;k.morphAttributes.position!==void 0&&(pt=1),k.morphAttributes.normal!==void 0&&(pt=2),k.morphAttributes.color!==void 0&&(pt=3);let Gt,K,ht,mt;if(et){let St=cn[et];Gt=St.vertexShader,K=St.fragmentShader}else{Gt=x.vertexShader,K=x.fragmentShader;let St=o.getVertexShaderStage(x),Zt=o.getFragmentShaderStage(x);o.update(x,St,Zt),ht=St.id,mt=Zt.id}let R=s.getRenderTarget(),C=s.state.buffers.depth.getReversed(),W=U.isInstancedMesh===!0,At=U.isBatchedMesh===!0,ct=!!x.map,Tt=!!x.matcap,Rt=!!X,jt=Rt&&X.isPMREMTexture===!0,He=!!x.aoMap,he=!!x.lightMap,Ai=!!x.bumpMap&&x.wireframe===!1,Se=!!x.normalMap,Oi=!!x.displacementMap,Je=!!x.emissiveMap,Mi=!!x.metalnessMap,Ri=!!x.roughnessMap,Ci=x.anisotropy>0,B=x.clearcoat>0,Pi=x.diffuseRoughness>0,be=x.dispersion>0,we=x.retroreflectivity>0,gt=x.iridescence>0,Ge=x.sheen>0,kt=x.transmission>0,Xt=Ci&&!!x.anisotropyMap,P=B&&!!x.clearcoatMap,b=B&&!!x.clearcoatNormalMap,H=B&&!!x.clearcoatRoughnessMap,st=Pi&&!!x.diffuseRoughnessMap,it=gt&&!!x.iridescenceMap,dt=gt&&!!x.iridescenceThicknessMap,xt=Ge&&!!x.sheenColorMap,j=Ge&&!!x.sheenRoughnessMap,Q=!!x.specularMap,ft=!!x.specularColorMap,Ct=!!x.specularIntensityMap,D=kt&&!!x.transmissionMap,J=kt&&!!x.thicknessMap,rt=!!x.gradientMap,ut=!!x.alphaMap,vt=x.alphaTest>0,Mt=!!x.alphaHash,Ht=!!x.extensions,at=an;x.toneMapped&&(R===null||R.isXRRenderTarget===!0)&&(at=s.toneMapping);let Yt=jt?X.isCompressedCubeTexture?X.image[0].mipmaps:X.mipmaps:null,Dt={shaderID:et,shaderType:x.type,shaderName:x.name,vertexShader:Gt,fragmentShader:K,defines:x.defines,customVertexShaderID:ht,customFragmentShaderID:mt,isRawShaderMaterial:x.isRawShaderMaterial===!0,glslVersion:x.glslVersion,precision:Y,batching:At,batchingColor:At&&U._colorsTexture!==null,instancing:W,instancingColor:W&&U.instanceColor!==null,instancingMorph:W&&U.morphTexture!==null,outputColorSpace:R===null?s.outputColorSpace:R.isXRRenderTarget===!0?R.texture.colorSpace:ie.workingColorSpace,alphaToCoverage:!!x.alphaToCoverage,map:ct,matcap:Tt,envMap:Rt,envMapMode:Rt&&X.mapping,envMapPMREM:jt,envMapMaxLod:jt?Yt.length-1:null,envMapSize:jt?Yt[0].width:null,aoMap:He,lightMap:he,bumpMap:Ai,normalMap:Se,displacementMap:Oi,emissiveMap:Je,normalMapObjectSpace:Se&&x.normalMapType===Du,normalMapTangentSpace:Se&&x.normalMapType===Yr,packedNormalMap:Se&&x.normalMapType===Yr&&ux(x.normalMap.format),metalnessMap:Mi,roughnessMap:Ri,anisotropy:Ci,anisotropyMap:Xt,clearcoat:B,clearcoatMap:P,clearcoatNormalMap:b,clearcoatRoughnessMap:H,diffuseRoughness:Pi,diffuseRoughnessMap:st,dispersion:be,retroreflection:we,iridescence:gt,iridescenceMap:it,iridescenceThicknessMap:dt,sheen:Ge,sheenColorMap:xt,sheenRoughnessMap:j,specularMap:Q,specularColorMap:ft,specularIntensityMap:Ct,transmission:kt,transmissionMap:D,thicknessMap:J,gradientMap:rt,opaque:x.transparent===!1&&x.blending===zn&&x.alphaToCoverage===!1,alphaMap:ut,alphaTest:vt,alphaHash:Mt,combine:x.combine,mapUv:ct&&f(x.map.channel),aoMapUv:He&&f(x.aoMap.channel),lightMapUv:he&&f(x.lightMap.channel),bumpMapUv:Ai&&f(x.bumpMap.channel),normalMapUv:Se&&f(x.normalMap.channel),displacementMapUv:Oi&&f(x.displacementMap.channel),emissiveMapUv:Je&&f(x.emissiveMap.channel),metalnessMapUv:Mi&&f(x.metalnessMap.channel),roughnessMapUv:Ri&&f(x.roughnessMap.channel),anisotropyMapUv:Xt&&f(x.anisotropyMap.channel),clearcoatMapUv:P&&f(x.clearcoatMap.channel),clearcoatNormalMapUv:b&&f(x.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:H&&f(x.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:st&&f(x.diffuseRoughnessMap.channel),iridescenceMapUv:it&&f(x.iridescenceMap.channel),iridescenceThicknessMapUv:dt&&f(x.iridescenceThicknessMap.channel),sheenColorMapUv:xt&&f(x.sheenColorMap.channel),sheenRoughnessMapUv:j&&f(x.sheenRoughnessMap.channel),specularMapUv:Q&&f(x.specularMap.channel),specularColorMapUv:ft&&f(x.specularColorMap.channel),specularIntensityMapUv:Ct&&f(x.specularIntensityMap.channel),transmissionMapUv:D&&f(x.transmissionMap.channel),thicknessMapUv:J&&f(x.thicknessMap.channel),alphaMapUv:ut&&f(x.alphaMap.channel),vertexTangents:!!k.attributes.tangent&&(Se||Ci),vertexNormals:!!k.attributes.normal,vertexColors:x.vertexColors,vertexAlphas:x.vertexColors===!0&&!!k.attributes.color&&k.attributes.color.itemSize===4,pointsUvs:U.isPoints===!0&&!!k.attributes.uv&&(ct||ut),fog:!!N,useFog:x.fog===!0,fogExp2:!!N&&N.isFogExp2,flatShading:x.wireframe===!1&&(x.flatShading===!0||k.attributes.normal===void 0&&Se===!1&&(x.isMeshLambertMaterial||x.isMeshPhongMaterial||x.isMeshStandardMaterial||x.isMeshPhysicalMaterial)),sizeAttenuation:x.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:C,skinning:U.isSkinnedMesh===!0,hasPositionAttribute:k.attributes.position!==void 0,morphTargets:k.morphAttributes.position!==void 0,morphNormals:k.morphAttributes.normal!==void 0,morphColors:k.morphAttributes.color!==void 0,morphTargetsCount:lt,morphTextureStride:pt,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:O.filter(St=>St.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:x.dithering,shadowMapEnabled:s.shadowMap.enabled&&I.length>0,shadowMapType:s.shadowMap.type,toneMapping:at,decodeVideoTexture:ct&&x.map.isVideoTexture===!0&&ie.getTransfer(x.map.colorSpace)===oe,decodeVideoTextureEmissive:Je&&x.emissiveMap.isVideoTexture===!0&&ie.getTransfer(x.emissiveMap.colorSpace)===oe,premultipliedAlpha:x.premultipliedAlpha,doubleSided:x.side===$e,flipSided:x.side===ti,useDepthPacking:x.depthPacking>=0,depthPacking:x.depthPacking||0,index0AttributeName:x.index0AttributeName,extensionClipCullDistance:Ht&&x.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ht&&x.extensions.multiDraw===!0||At)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:x.customProgramCacheKey()};return Dt.vertexUv1s=l.has(1),Dt.vertexUv2s=l.has(2),Dt.vertexUv3s=l.has(3),l.clear(),Dt}function y(x){let M=[];if(x.shaderID?M.push(x.shaderID):(M.push(x.customVertexShaderID),M.push(x.customFragmentShaderID)),x.defines!==void 0)for(let I in x.defines)M.push(I),M.push(x.defines[I]);return x.isRawShaderMaterial===!1&&(m(M,x),g(M,x)),M.push(x.customProgramCacheKey),M.join()}function m(x,M){x.push(M.precision),x.push(M.outputColorSpace),x.push(M.envMapMode),x.push(M.envMapPMREM),x.push(M.envMapMaxLod),x.push(M.envMapSize),x.push(M.mapUv),x.push(M.alphaMapUv),x.push(M.lightMapUv),x.push(M.aoMapUv),x.push(M.bumpMapUv),x.push(M.normalMapUv),x.push(M.displacementMapUv),x.push(M.emissiveMapUv),x.push(M.metalnessMapUv),x.push(M.roughnessMapUv),x.push(M.anisotropyMapUv),x.push(M.clearcoatMapUv),x.push(M.clearcoatNormalMapUv),x.push(M.clearcoatRoughnessMapUv),x.push(M.diffuseRoughnessMapUv),x.push(M.iridescenceMapUv),x.push(M.iridescenceThicknessMapUv),x.push(M.sheenColorMapUv),x.push(M.sheenRoughnessMapUv),x.push(M.specularMapUv),x.push(M.specularColorMapUv),x.push(M.specularIntensityMapUv),x.push(M.transmissionMapUv),x.push(M.thicknessMapUv),x.push(M.combine),x.push(M.fogExp2),x.push(M.sizeAttenuation),x.push(M.morphTargetsCount),x.push(M.numSunLights),x.push(M.numDirLights),x.push(M.numPointLights),x.push(M.numSpotLights),x.push(M.numSpotLightMaps),x.push(M.numHemiLights),x.push(M.numRectAreaLights),x.push(M.numSunLightShadows),x.push(M.numDirLightShadows),x.push(M.numPointLightShadows),x.push(M.numSpotLightShadows),x.push(M.numSpotLightShadowsWithMaps),x.push(M.numLightProbeGrids),x.push(M.shadowMapType),x.push(M.toneMapping),x.push(M.numClippingPlanes),x.push(M.numClipIntersection),x.push(M.depthPacking)}function g(x,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),x.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),x.push(a.mask)}function _(x){let M=d[x.type],I;if(M){let A=cn[M];I=qu.clone(A.uniforms)}else I=x.uniforms;return I}function w(x,M){let I=h.get(M);return I!==void 0?++I.usedTimes:(I=new cx(s,M,x,n),c.push(I),h.set(M,I)),I}function v(x){if(--x.usedTimes===0){let M=c.indexOf(x);c[M]=c[c.length-1],c.pop(),h.delete(x.cacheKey),x.destroy()}}function T(x){o.remove(x)}function S(){o.dispose()}return{getParameters:p,getProgramCacheKey:y,getUniforms:_,acquireProgram:w,releaseProgram:v,releaseShaderCache:T,programs:c,dispose:S}}function fx(){let s=new WeakMap;function t(a){return s.has(a)}function e(a){let o=s.get(a);return o===void 0&&(o={},s.set(a,o)),o}function i(a){s.delete(a)}function n(a,o,l){s.get(a)[o]=l}function r(){s=new WeakMap}return{has:t,get:e,remove:i,update:n,dispose:r}}function px(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.material.id!==t.material.id?s.material.id-t.material.id:s.materialVariant!==t.materialVariant?s.materialVariant-t.materialVariant:s.z!==t.z?s.z-t.z:s.id-t.id}function dd(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.z!==t.z?t.z-s.z:s.id-t.id}function fd(){let s=[],t=0,e=[],i=[],n=[];function r(){t=0,e.length=0,i.length=0,n.length=0}function a(d){let f=0;return d.isInstancedMesh&&(f+=2),d.isSkinnedMesh&&(f+=1),f}function o(d,f,p,y,m,g){let _=s[t];return _===void 0?(_={id:d.id,object:d,geometry:f,material:p,materialVariant:a(d),groupOrder:y,renderOrder:d.renderOrder,z:m,group:g},s[t]=_):(_.id=d.id,_.object=d,_.geometry=f,_.material=p,_.materialVariant=a(d),_.groupOrder=y,_.renderOrder=d.renderOrder,_.z=m,_.group=g),t++,_}function l(d,f,p,y,m,g,_){_.reversedDepth===!0&&(m=-m);let w=o(d,f,p,y,m,g);p.transmission>0?i.push(w):p.transparent===!0?n.push(w):e.push(w)}function c(d,f,p,y,m,g){let _=o(d,f,p,y,m,g);p.transmission>0?i.unshift(_):p.transparent===!0?n.unshift(_):e.unshift(_)}function h(d,f){e.length>1&&e.sort(d||px),i.length>1&&i.sort(f||dd),n.length>1&&n.sort(f||dd)}function u(){for(let d=t,f=s.length;d<f;d++){let p=s[d];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:i,transparent:n,init:r,push:l,unshift:c,finish:u,sort:h}}function mx(){let s=new WeakMap;function t(i,n){let r=s.get(i),a;return r===void 0?(a=new fd,s.set(i,[a])):n>=r.length?(a=new fd,r.push(a)):a=r[n],a}function e(){s=new WeakMap}return{get:t,dispose:e}}function gx(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new L,color:new Ut};break;case"SpotLight":e={position:new L,direction:new L,color:new Ut,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new L,color:new Ut,distance:0,decay:0};break;case"HemisphereLight":e={direction:new L,skyColor:new Ut,groundColor:new Ut};break;case"RectAreaLight":e={color:new Ut,position:new L,halfWidth:new L,halfHeight:new L};break}return s[t.id]=e,e}}}function xx(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ft};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ft};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Ft,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[t.id]=e,e}}}var yx=0;function _x(s,t){return(t.castShadow?2:0)-(s.castShadow?2:0)+(t.map?1:0)-(s.map?1:0)}function vx(s){let t=new gx,e=xx(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},n=new L,r=new pe,a=new pe;function o(c){let h=0,u=0,d=0,f=0,p=0,y=0,m=0,g=0,_=0,w=0,v=0,T=0,S=0,x=0,M=0,I=0;c.sort(_x);for(let U=0,O=c.length;U<O;U++){let N=c[U],k=N.color,q=N.intensity,$=N.distance,X=null;if(N.shadow&&N.shadow.map&&(N.shadow.map.texture.format===Hn?X=N.shadow.map.texture:X=N.shadow.map.depthTexture||N.shadow.map.texture),N.isAmbientLight)h+=k.r*q,u+=k.g*q,d+=k.b*q;else if(N.isSunLight){let et=t.get(N);if(et.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let Y=N.shadow,tt=e.get(N);tt.shadowIntensity=Y.intensity,tt.shadowBias=Y.bias,tt.shadowNormalBias=Y.normalBias,tt.shadowRadius=Y.radius,tt.shadowMapSize.copy(Y.mapSize).multiply(Y.getFrameExtents()),i.sunShadow[p]=tt,i.sunShadowMap[p]=X;let lt=Y.getViewportCount();for(let pt=0;pt<lt;pt++)i.sunShadowMatrix[y+pt]=Y.getMatrix(pt),i.sunShadowCascade[y+pt]=Y._cascadeData[pt];y+=lt,p++}i.sun[f]=et,f++}else if(N.isDirectionalLight){let et=t.get(N);if(et.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let Y=N.shadow,tt=e.get(N);tt.shadowIntensity=Y.intensity,tt.shadowBias=Y.bias,tt.shadowNormalBias=Y.normalBias,tt.shadowRadius=Y.radius,tt.shadowMapSize=Y.mapSize,i.directionalShadow[m]=tt,i.directionalShadowMap[m]=X,i.directionalShadowMatrix[m]=N.shadow.matrix,T++}i.directional[m]=et,m++}else if(N.isSpotLight){let et=t.get(N);et.position.setFromMatrixPosition(N.matrixWorld),et.color.copy(k).multiplyScalar(q),et.distance=$,et.coneCos=Math.cos(N.angle),et.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),et.decay=N.decay,i.spot[_]=et;let Y=N.shadow;if(N.map&&(i.spotLightMap[M]=N.map,M++,Y.updateMatrices(N),N.castShadow&&I++),i.spotLightMatrix[_]=Y.matrix,N.castShadow){let tt=e.get(N);tt.shadowIntensity=Y.intensity,tt.shadowBias=Y.bias,tt.shadowNormalBias=Y.normalBias,tt.shadowRadius=Y.radius,tt.shadowMapSize=Y.mapSize,i.spotShadow[_]=tt,i.spotShadowMap[_]=X,x++}_++}else if(N.isRectAreaLight){let et=t.get(N);et.color.copy(k).multiplyScalar(q),et.halfWidth.set(N.width*.5,0,0),et.halfHeight.set(0,N.height*.5,0),i.rectArea[w]=et,w++}else if(N.isPointLight){let et=t.get(N);if(et.color.copy(N.color).multiplyScalar(N.intensity),et.distance=N.distance,et.decay=N.decay,N.castShadow){let Y=N.shadow,tt=e.get(N);tt.shadowIntensity=Y.intensity,tt.shadowBias=Y.bias,tt.shadowNormalBias=Y.normalBias,tt.shadowRadius=Y.radius,tt.shadowMapSize=Y.mapSize,tt.shadowCameraNear=Y.camera.near,tt.shadowCameraFar=Y.camera.far,i.pointShadow[g]=tt,i.pointShadowMap[g]=X,i.pointShadowMatrix[g]=N.shadow.matrix,S++}i.point[g]=et,g++}else if(N.isHemisphereLight){let et=t.get(N);et.skyColor.copy(N.color).multiplyScalar(q),et.groundColor.copy(N.groundColor).multiplyScalar(q),i.hemi[v]=et,v++}}w>0&&(s.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=bt.LTC_FLOAT_1,i.rectAreaLTC2=bt.LTC_FLOAT_2):(i.rectAreaLTC1=bt.LTC_HALF_1,i.rectAreaLTC2=bt.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=d;let A=i.hash;(A.sunLength!==f||A.directionalLength!==m||A.pointLength!==g||A.spotLength!==_||A.rectAreaLength!==w||A.hemiLength!==v||A.numSunShadows!==p||A.numDirectionalShadows!==T||A.numPointShadows!==S||A.numSpotShadows!==x||A.numSpotMaps!==M)&&(i.sun.length=f,i.directional.length=m,i.spot.length=_,i.rectArea.length=w,i.point.length=g,i.hemi.length=v,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=y,i.sunShadowCascade.length=y,i.directionalShadow.length=T,i.directionalShadowMap.length=T,i.directionalShadowMatrix.length=T,i.pointShadow.length=S,i.pointShadowMap.length=S,i.pointShadowMatrix.length=S,i.spotShadow.length=x,i.spotShadowMap.length=x,i.spotLightMatrix.length=x+M-I,i.spotLightMap.length=M,i.numSpotLightShadowsWithMaps=I,A.sunLength=f,A.directionalLength=m,A.pointLength=g,A.spotLength=_,A.rectAreaLength=w,A.hemiLength=v,A.numSunShadows=p,A.numDirectionalShadows=T,A.numPointShadows=S,A.numSpotShadows=x,A.numSpotMaps=M,i.version=yx++)}function l(c,h){let u=0,d=0,f=0,p=0,y=0,m=0,g=h.matrixWorldInverse;for(let _=0,w=c.length;_<w;_++){let v=c[_];if(v.isSunLight){let T=i.sun[u];T.direction.setFromMatrixPosition(v.matrixWorld),T.direction.transformDirection(g),u++}else if(v.isDirectionalLight){let T=i.directional[d];T.direction.setFromMatrixPosition(v.matrixWorld),n.setFromMatrixPosition(v.target.matrixWorld),T.direction.sub(n),T.direction.transformDirection(g),d++}else if(v.isSpotLight){let T=i.spot[p];T.position.setFromMatrixPosition(v.matrixWorld),T.position.applyMatrix4(g),T.direction.setFromMatrixPosition(v.matrixWorld),n.setFromMatrixPosition(v.target.matrixWorld),T.direction.sub(n),T.direction.transformDirection(g),p++}else if(v.isRectAreaLight){let T=i.rectArea[y];T.position.setFromMatrixPosition(v.matrixWorld),T.position.applyMatrix4(g),a.identity(),r.copy(v.matrixWorld),r.premultiply(g),a.extractRotation(r),T.halfWidth.set(v.width*.5,0,0),T.halfHeight.set(0,v.height*.5,0),T.halfWidth.applyMatrix4(a),T.halfHeight.applyMatrix4(a),y++}else if(v.isPointLight){let T=i.point[f];T.position.setFromMatrixPosition(v.matrixWorld),T.position.applyMatrix4(g),f++}else if(v.isHemisphereLight){let T=i.hemi[m];T.direction.setFromMatrixPosition(v.matrixWorld),T.direction.transformDirection(g),m++}}}return{setup:o,setupView:l,state:i}}function pd(s){let t=new vx(s),e=[],i=[],n=[];function r(u){h.camera=u,e.length=0,i.length=0,n.length=0}function a(u){u.isLightProbeGrid?n.push(u):e.push(u)}function o(u){i.push(u)}function l(){t.setup(e),n.sort((u,d)=>u.priority-d.priority||u.id-d.id)}function c(u){t.setupView(e,u)}let h={lightsArray:e,shadowsArray:i,lightProbeGridArray:n,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function Mx(s){let t=new WeakMap;function e(n,r=0){let a=t.get(n),o;return a===void 0?(o=new pd(s),t.set(n,[o])):r>=a.length?(o=new pd(s),a.push(o)):o=a[r],o}function i(){t=new WeakMap}return{get:e,dispose:i}}var Sx=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,bx=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,wx=[new L(1,0,0),new L(-1,0,0),new L(0,1,0),new L(0,-1,0),new L(0,0,1),new L(0,0,-1)],Ex=[new L(0,-1,0),new L(0,-1,0),new L(0,0,1),new L(0,0,-1),new L(0,-1,0),new L(0,-1,0)],md=new pe,$r=new L,Zc=new L;function Tx(s,t,e){let i=new Nn,n=new Ft,r=new Ft,a=new xe,o=new ro,l=new ao,c={},h=e.maxTextureSize,u={[Bn]:ti,[ti]:Bn,[$e]:$e},d=new _i({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Ft},radius:{value:4}},vertexShader:Sx,fragmentShader:bx}),f=d.clone();f.defines.HORIZONTAL_PASS=1;let p=new Ie;p.setAttribute("position",new ci(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let y=new ot(p,d),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=is;let g=this.type;this.render=function(S,x,M){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||S.length===0)return;this.type===hu&&(Bt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=is);let I=s.getRenderTarget(),A=s.getActiveCubeFace(),U=s.getActiveMipmapLevel(),O=s.state;O.setBlending(ns),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);let N=g!==this.type;N&&x.traverse(function(k){k.material&&(Array.isArray(k.material)?k.material.forEach(q=>q.needsUpdate=!0):k.material.needsUpdate=!0)});for(let k=0,q=S.length;k<q;k++){let $=S[k],X=$.shadow;if(X===void 0){Bt("WebGLShadowMap:",$,"has no shadow.");continue}if(X.autoUpdate===!1&&X.needsUpdate===!1)continue;n.copy(X.mapSize);let et=X.getFrameExtents();n.multiply(et),r.copy(X.mapSize),(n.x>h||n.y>h)&&(n.x>h&&(r.x=Math.floor(h/et.x),n.x=r.x*et.x,X.mapSize.x=r.x),n.y>h&&(r.y=Math.floor(h/et.y),n.y=r.y*et.y,X.mapSize.y=r.y));let Y=s.state.buffers.depth.getReversed();if(X.camera._reversedDepth=Y,X.map===null||N===!0){if(X.map!==null&&(X.map.depthTexture!==null&&(X.map.depthTexture.dispose(),X.map.depthTexture=null),X.map.dispose()),this.type===Xs){if($.isPointLight){Bt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}X.map=new wi(n.x,n.y,{format:Hn,type:Yi,minFilter:pi,magFilter:pi,generateMipmaps:!1}),X.map.texture.name=$.name+".shadowMap",X.map.depthTexture=new yn(n.x,n.y,Ui),X.map.depthTexture.name=$.name+".shadowMapDepth",X.map.depthTexture.format=sn,X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Te,X.map.depthTexture.magFilter=Te}else $.isPointLight?(X.map=new Jr(n.x),X.map.depthTexture=new Pr(n.x,qi)):(X.map=new wi(n.x,n.y),X.map.depthTexture=new yn(n.x,n.y,qi)),X.map.depthTexture.name=$.name+".shadowMap",X.map.depthTexture.format=sn,this.type===is?(X.map.depthTexture.compareFunction=Y?Ic:Pc,X.map.depthTexture.minFilter=pi,X.map.depthTexture.magFilter=pi):(X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=Te,X.map.depthTexture.magFilter=Te);X.camera.updateProjectionMatrix()}X.map.isWebGLCubeRenderTarget!==!0&&(X.map.width!==n.x||X.map.height!==n.y)&&X.map.setSize(n.x,n.y);let tt=X.map.isWebGLCubeRenderTarget?6:X.getViewportCount();$.isPointLight!==!0&&X.updateMatrices($,M);let lt=(X.camera.layers.mask&4294967294)!==0?X.camera.layers:M.layers;for(let pt=0;pt<tt;pt++){let Gt=X.getCamera(pt);if($.isPointLight){let K=X.camera,ht=X.matrix,mt=$.distance||K.far;mt!==K.far&&(K.far=mt,K.updateProjectionMatrix()),$r.setFromMatrixPosition($.matrixWorld),K.position.copy($r),Zc.copy(K.position),Zc.add(wx[pt]),K.up.copy(Ex[pt]),K.lookAt(Zc),K.updateMatrixWorld(),ht.makeTranslation(-$r.x,-$r.y,-$r.z),md.multiplyMatrices(K.projectionMatrix,K.matrixWorldInverse),X._frustum.setFromProjectionMatrix(md,K.coordinateSystem,K.reversedDepth)}if(X.map.isWebGLCubeRenderTarget)s.setRenderTarget(X.map,pt),s.clear();else{pt===0&&(s.setRenderTarget(X.map),s.clear());let K=X.getViewport(pt);a.set(r.x*K.x,r.y*K.y,r.x*K.z,r.y*K.w),O.viewport(a)}i=X.getFrustum(pt),v(x,M,Gt,$,lt,this.type)}X.isPointLightShadow!==!0&&this.type===Xs&&_(X,M),X.needsUpdate=!1}g=this.type,m.needsUpdate=!1,s.setRenderTarget(I,A,U)};function _(S,x){let M=t.update(y);d.defines.VSM_SAMPLES!==S.blurSamples&&(d.defines.VSM_SAMPLES=S.blurSamples,f.defines.VSM_SAMPLES=S.blurSamples,d.needsUpdate=!0,f.needsUpdate=!0),S.mapPass===null?S.mapPass=new wi(n.x,n.y,{format:Hn,type:Yi}):(S.mapPass.width!==S.map.width||S.mapPass.height!==S.map.height)&&S.mapPass.setSize(S.map.width,S.map.height),d.uniforms.shadow_pass.value=S.map.depthTexture,d.uniforms.resolution.value.set(S.map.width,S.map.height),d.uniforms.radius.value=S.radius,s.setRenderTarget(S.mapPass),s.clear(),s.renderBufferDirect(x,null,M,d,y,null),f.uniforms.shadow_pass.value=S.mapPass.texture,f.uniforms.resolution.value.set(S.map.width,S.map.height),f.uniforms.radius.value=S.radius,s.setRenderTarget(S.map),s.clear(),s.renderBufferDirect(x,null,M,f,y,null)}function w(S,x,M,I){let A=null,U=M.isPointLight===!0?S.customDistanceMaterial:S.customDepthMaterial;if(U!==void 0)A=U;else if(A=M.isPointLight===!0?l:o,s.localClippingEnabled&&x.clipShadows===!0&&Array.isArray(x.clippingPlanes)&&x.clippingPlanes.length!==0||x.displacementMap&&x.displacementScale!==0||x.alphaMap&&x.alphaTest>0||x.map&&x.alphaTest>0||x.alphaToCoverage===!0){let O=A.uuid,N=x.uuid,k=c[O];k===void 0&&(k={},c[O]=k);let q=k[N];q===void 0&&(q=A.clone(),k[N]=q,x.addEventListener("dispose",T)),A=q}if(A.visible=x.visible,A.wireframe=x.wireframe,I===Xs?A.side=x.shadowSide!==null?x.shadowSide:x.side:A.side=x.shadowSide!==null?x.shadowSide:u[x.side],A.alphaMap=x.alphaMap,A.alphaTest=x.alphaToCoverage===!0?.5:x.alphaTest,A.map=x.map,A.clipShadows=x.clipShadows,A.clippingPlanes=x.clippingPlanes,A.clipIntersection=x.clipIntersection,A.displacementMap=x.displacementMap,A.displacementScale=x.displacementScale,A.displacementBias=x.displacementBias,A.wireframeLinewidth=x.wireframeLinewidth,A.linewidth=x.linewidth,M.isPointLight===!0&&A.isMeshDistanceMaterial===!0){let O=s.properties.get(A);O.light=M}return A}function v(S,x,M,I,A,U){if(S.visible===!1)return;if(S.layers.test(A)&&(S.isMesh||S.isLine||S.isPoints)&&(S.castShadow||S.receiveShadow&&U===Xs)&&(!S.frustumCulled||S.intersectsFrustum(i))){S.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,S.matrixWorld);let k=t.update(S),q=S.material;if(Array.isArray(q)){let $=k.groups;for(let X=0,et=$.length;X<et;X++){let Y=$[X],tt=q[Y.materialIndex];if(tt&&tt.visible){let lt=w(S,tt,I,U);S.onBeforeShadow(s,S,x,M,k,lt,Y),s.renderBufferDirect(M,null,k,lt,S,Y),S.onAfterShadow(s,S,x,M,k,lt,Y)}}}else if(q.visible){let $=w(S,q,I,U);S.onBeforeShadow(s,S,x,M,k,$,null),s.renderBufferDirect(M,null,k,$,S,null),S.onAfterShadow(s,S,x,M,k,$,null)}}let N=S.children;for(let k=0,q=N.length;k<q;k++)v(N[k],x,M,I,A,U)}function T(S){S.target.removeEventListener("dispose",T);for(let M in c){let I=c[M],A=S.target.uuid;A in I&&(I[A].dispose(),delete I[A])}}}function Ax(s,t){function e(){let D=!1,J=new xe,rt=null,ut=new xe(0,0,0,0);return{setMask:function(vt){rt!==vt&&!D&&(s.colorMask(vt,vt,vt,vt),rt=vt)},setLocked:function(vt){D=vt},setClear:function(vt,Mt,Ht,at,Yt){Yt===!0&&(vt*=at,Mt*=at,Ht*=at),J.set(vt,Mt,Ht,at),ut.equals(J)===!1&&(s.clearColor(vt,Mt,Ht,at),ut.copy(J))},reset:function(){D=!1,rt=null,ut.set(-1,0,0,0)}}}function i(){let D=!1,J=!1,rt=null,ut=null,vt=null;return{setReversed:function(Mt){if(J!==Mt){let Ht=t.get("EXT_clip_control");Mt?Ht.clipControlEXT(Ht.LOWER_LEFT_EXT,Ht.ZERO_TO_ONE_EXT):Ht.clipControlEXT(Ht.LOWER_LEFT_EXT,Ht.NEGATIVE_ONE_TO_ONE_EXT),J=Mt;let at=vt;vt=null,this.setClear(at)}},getReversed:function(){return J},setTest:function(Mt){Mt?C(s.DEPTH_TEST):W(s.DEPTH_TEST)},setMask:function(Mt){rt!==Mt&&!D&&(s.depthMask(Mt),rt=Mt)},setFunc:function(Mt){if(J&&(Mt=Vu[Mt]),ut!==Mt){switch(Mt){case za:s.depthFunc(s.NEVER);break;case ka:s.depthFunc(s.ALWAYS);break;case Ha:s.depthFunc(s.LESS);break;case Cs:s.depthFunc(s.LEQUAL);break;case Ga:s.depthFunc(s.EQUAL);break;case Va:s.depthFunc(s.GEQUAL);break;case Wa:s.depthFunc(s.GREATER);break;case Xa:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}ut=Mt}},setLocked:function(Mt){D=Mt},setClear:function(Mt){vt!==Mt&&(vt=Mt,J&&(Mt=1-Mt),s.clearDepth(Mt))},reset:function(){D=!1,rt=null,ut=null,vt=null,J=!1}}}function n(){let D=!1,J=null,rt=null,ut=null,vt=null,Mt=null,Ht=null,at=null,Yt=null;return{setTest:function(Dt){D||(Dt?C(s.STENCIL_TEST):W(s.STENCIL_TEST))},setMask:function(Dt){J!==Dt&&!D&&(s.stencilMask(Dt),J=Dt)},setFunc:function(Dt,St,Zt){(rt!==Dt||ut!==St||vt!==Zt)&&(s.stencilFunc(Dt,St,Zt),rt=Dt,ut=St,vt=Zt)},setOp:function(Dt,St,Zt){(Mt!==Dt||Ht!==St||at!==Zt)&&(s.stencilOp(Dt,St,Zt),Mt=Dt,Ht=St,at=Zt)},setLocked:function(Dt){D=Dt},setClear:function(Dt){Yt!==Dt&&(s.clearStencil(Dt),Yt=Dt)},reset:function(){D=!1,J=null,rt=null,ut=null,vt=null,Mt=null,Ht=null,at=null,Yt=null}}}let r=new e,a=new i,o=new n,l={},c=new WeakMap,h={},u={},d={},f=new WeakMap,p=[],y=null,m=!1,g=null,_=null,w=null,v=null,T=null,S=null,x=null,M=new Ut(0,0,0),I=0,A=!1,U=null,O=null,N=null,k=null,q=null,$=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),X=!1,et=0,Y=s.getParameter(s.VERSION);Y.indexOf("WebGL")!==-1?(et=parseFloat(/^WebGL (\d)/.exec(Y)[1]),X=et>=1):Y.indexOf("OpenGL ES")!==-1&&(et=parseFloat(/^OpenGL ES (\d)/.exec(Y)[1]),X=et>=2);let tt=null,lt={},pt=s.getParameter(s.SCISSOR_BOX),Gt=s.getParameter(s.VIEWPORT),K=new xe().fromArray(pt),ht=new xe().fromArray(Gt);function mt(D,J,rt,ut){let vt=new Uint8Array(4),Mt=s.createTexture();s.bindTexture(D,Mt),s.texParameteri(D,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(D,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Ht=0;Ht<rt;Ht++)D===s.TEXTURE_3D||D===s.TEXTURE_2D_ARRAY?s.texImage3D(J,0,s.RGBA,1,1,ut,0,s.RGBA,s.UNSIGNED_BYTE,vt):s.texImage2D(J+Ht,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,vt);return Mt}let R={};R[s.TEXTURE_2D]=mt(s.TEXTURE_2D,s.TEXTURE_2D,1),R[s.TEXTURE_CUBE_MAP]=mt(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),R[s.TEXTURE_2D_ARRAY]=mt(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),R[s.TEXTURE_3D]=mt(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),C(s.DEPTH_TEST),a.setFunc(Cs),Se(!1),Oi(hc),C(s.CULL_FACE),he(ns);function C(D){h[D]!==!0&&(s.enable(D),h[D]=!0)}function W(D){h[D]!==!1&&(s.disable(D),h[D]=!1)}function At(D,J){return D===s.FRAMEBUFFER?d[s.DRAW_FRAMEBUFFER]===J&&d[s.READ_FRAMEBUFFER]===J?!1:(s.bindFramebuffer(s.FRAMEBUFFER,J),d[s.DRAW_FRAMEBUFFER]=J,d[s.READ_FRAMEBUFFER]=J,!0):d[D]===J?!1:(s.bindFramebuffer(D,J),d[D]=J,!0)}function ct(D){return D===s.FRAMEBUFFER&&(D=s.DRAW_FRAMEBUFFER),d[D]||null}function Tt(D,J){let rt=p,ut=!1;if(D){rt=f.get(J),rt===void 0&&(rt=[],f.set(J,rt));let vt=D.textures;if(rt.length!==vt.length||rt[0]!==s.COLOR_ATTACHMENT0){for(let Mt=0,Ht=vt.length;Mt<Ht;Mt++)rt[Mt]=s.COLOR_ATTACHMENT0+Mt;rt.length=vt.length,ut=!0}}else rt[0]!==s.BACK&&(rt[0]=s.BACK,ut=!0);ut&&s.drawBuffers(rt)}function Rt(D){return y!==D?(s.useProgram(D),y=D,!0):!1}let jt={[ss]:s.FUNC_ADD,[du]:s.FUNC_SUBTRACT,[fu]:s.FUNC_REVERSE_SUBTRACT};jt[pu]=s.MIN,jt[mu]=s.MAX;let He={[gu]:s.ZERO,[xu]:s.ONE,[yu]:s.SRC_COLOR,[fc]:s.SRC_ALPHA,[wu]:s.SRC_ALPHA_SATURATE,[Su]:s.DST_COLOR,[vu]:s.DST_ALPHA,[_u]:s.ONE_MINUS_SRC_COLOR,[pc]:s.ONE_MINUS_SRC_ALPHA,[bu]:s.ONE_MINUS_DST_COLOR,[Mu]:s.ONE_MINUS_DST_ALPHA,[Eu]:s.CONSTANT_COLOR,[Tu]:s.ONE_MINUS_CONSTANT_COLOR,[Au]:s.CONSTANT_ALPHA,[Ru]:s.ONE_MINUS_CONSTANT_ALPHA};function he(D,J,rt,ut,vt,Mt,Ht,at,Yt,Dt){if(D===ns){m===!0&&(W(s.BLEND),m=!1);return}if(m===!1&&(C(s.BLEND),m=!0),D!==uu){if(D!==g||Dt!==A){if((_!==ss||T!==ss)&&(s.blendEquation(s.FUNC_ADD),_=ss,T=ss),Dt)switch(D){case zn:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case me:s.blendFunc(s.ONE,s.ONE);break;case uc:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case dc:s.blendFuncSeparate(s.DST_COLOR,s.ONE_MINUS_SRC_ALPHA,s.ZERO,s.ONE);break;default:Ot("WebGLState: Invalid blending: ",D);break}else switch(D){case zn:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case me:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE,s.ONE,s.ONE);break;case uc:Ot("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case dc:Ot("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ot("WebGLState: Invalid blending: ",D);break}w=null,v=null,S=null,x=null,M.set(0,0,0),I=0,g=D,A=Dt}return}vt=vt||J,Mt=Mt||rt,Ht=Ht||ut,(J!==_||vt!==T)&&(s.blendEquationSeparate(jt[J],jt[vt]),_=J,T=vt),(rt!==w||ut!==v||Mt!==S||Ht!==x)&&(s.blendFuncSeparate(He[rt],He[ut],He[Mt],He[Ht]),w=rt,v=ut,S=Mt,x=Ht),(at.equals(M)===!1||Yt!==I)&&(s.blendColor(at.r,at.g,at.b,Yt),M.copy(at),I=Yt),g=D,A=!1}function Ai(D,J){D.side===$e?W(s.CULL_FACE):C(s.CULL_FACE);let rt=D.side===ti;J&&(rt=!rt),Se(rt),D.blending===zn&&D.transparent===!1?he(ns):he(D.blending,D.blendEquation,D.blendSrc,D.blendDst,D.blendEquationAlpha,D.blendSrcAlpha,D.blendDstAlpha,D.blendColor,D.blendAlpha,D.premultipliedAlpha),a.setFunc(D.depthFunc),a.setTest(D.depthTest),a.setMask(D.depthWrite),r.setMask(D.colorWrite);let ut=D.stencilWrite;o.setTest(ut),ut&&(o.setMask(D.stencilWriteMask),o.setFunc(D.stencilFunc,D.stencilRef,D.stencilFuncMask),o.setOp(D.stencilFail,D.stencilZFail,D.stencilZPass)),Mi(D.polygonOffset,D.polygonOffsetFactor,D.polygonOffsetUnits),D.alphaToCoverage===!0?C(s.SAMPLE_ALPHA_TO_COVERAGE):W(s.SAMPLE_ALPHA_TO_COVERAGE)}function Se(D){U!==D&&(D?s.frontFace(s.CW):s.frontFace(s.CCW),U=D)}function Oi(D){D!==lu?(C(s.CULL_FACE),D!==O&&(D===hc?s.cullFace(s.BACK):D===cu?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):W(s.CULL_FACE),O=D}function Je(D){D!==N&&(X&&s.lineWidth(D),N=D)}function Mi(D,J,rt){D?(C(s.POLYGON_OFFSET_FILL),(k!==J||q!==rt)&&(k=J,q=rt,a.getReversed()&&(J=-J,rt=-rt),s.polygonOffset(J,rt))):W(s.POLYGON_OFFSET_FILL)}function Ri(D){D?C(s.SCISSOR_TEST):W(s.SCISSOR_TEST)}function Ci(D){D===void 0&&(D=s.TEXTURE0+$-1),tt!==D&&(s.activeTexture(D),tt=D)}function B(D,J,rt){rt===void 0&&(tt===null?rt=s.TEXTURE0+$-1:rt=tt);let ut=lt[rt];ut===void 0&&(ut={type:void 0,texture:void 0},lt[rt]=ut),(ut.type!==D||ut.texture!==J)&&(tt!==rt&&(s.activeTexture(rt),tt=rt),s.bindTexture(D,J||R[D]),ut.type=D,ut.texture=J)}function Pi(){let D=lt[tt];D!==void 0&&D.type!==void 0&&(s.bindTexture(D.type,null),D.type=void 0,D.texture=void 0)}function be(){try{s.compressedTexImage2D(...arguments)}catch(D){Ot("WebGLState:",D)}}function we(){try{s.compressedTexImage3D(...arguments)}catch(D){Ot("WebGLState:",D)}}function gt(){try{s.texSubImage2D(...arguments)}catch(D){Ot("WebGLState:",D)}}function Ge(){try{s.texSubImage3D(...arguments)}catch(D){Ot("WebGLState:",D)}}function kt(){try{s.compressedTexSubImage2D(...arguments)}catch(D){Ot("WebGLState:",D)}}function Xt(){try{s.compressedTexSubImage3D(...arguments)}catch(D){Ot("WebGLState:",D)}}function P(){try{s.texStorage2D(...arguments)}catch(D){Ot("WebGLState:",D)}}function b(){try{s.texStorage3D(...arguments)}catch(D){Ot("WebGLState:",D)}}function H(){try{s.texImage2D(...arguments)}catch(D){Ot("WebGLState:",D)}}function st(){try{s.texImage3D(...arguments)}catch(D){Ot("WebGLState:",D)}}function it(D){return u[D]!==void 0?u[D]:s.getParameter(D)}function dt(D,J){u[D]!==J&&(s.pixelStorei(D,J),u[D]=J)}function xt(D){K.equals(D)===!1&&(s.scissor(D.x,D.y,D.z,D.w),K.copy(D))}function j(D){ht.equals(D)===!1&&(s.viewport(D.x,D.y,D.z,D.w),ht.copy(D))}function Q(D,J){let rt=c.get(J);rt===void 0&&(rt=new WeakMap,c.set(J,rt));let ut=rt.get(D);ut===void 0&&(ut=s.getUniformBlockIndex(J,D.name),s.uniformBlockBinding(J,ut,ut),rt.set(D,ut))}function ft(D,J,rt){let vt=c.get(J).get(D);l[vt]!==rt&&(s.bindBufferBase(s.UNIFORM_BUFFER,vt,rt),l[vt]=rt)}function Ct(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),a.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),s.pixelStorei(s.PACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!1),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,s.BROWSER_DEFAULT_WEBGL),s.pixelStorei(s.PACK_ROW_LENGTH,0),s.pixelStorei(s.PACK_SKIP_PIXELS,0),s.pixelStorei(s.PACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_ROW_LENGTH,0),s.pixelStorei(s.UNPACK_IMAGE_HEIGHT,0),s.pixelStorei(s.UNPACK_SKIP_PIXELS,0),s.pixelStorei(s.UNPACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_SKIP_IMAGES,0),h={},u={},tt=null,lt={},d={},l={},f=new WeakMap,p=[],y=null,m=!1,g=null,_=null,w=null,v=null,T=null,S=null,x=null,M=new Ut(0,0,0),I=0,A=!1,U=null,O=null,N=null,k=null,q=null,K.set(0,0,s.canvas.width,s.canvas.height),ht.set(0,0,s.canvas.width,s.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:C,disable:W,bindFramebuffer:At,getBoundFramebuffer:ct,drawBuffers:Tt,useProgram:Rt,setBlending:he,setMaterial:Ai,setFlipSided:Se,setCullFace:Oi,setLineWidth:Je,setPolygonOffset:Mi,setScissorTest:Ri,activeTexture:Ci,bindTexture:B,unbindTexture:Pi,compressedTexImage2D:be,compressedTexImage3D:we,texImage2D:H,texImage3D:st,pixelStorei:dt,getParameter:it,updateUBOMapping:Q,uniformBlockBinding:ft,texStorage2D:P,texStorage3D:b,texSubImage2D:gt,texSubImage3D:Ge,compressedTexSubImage2D:kt,compressedTexSubImage3D:Xt,scissor:xt,viewport:j,reset:Ct}}function Rx(s,t,e,i,n,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Ft,h=new WeakMap,u=new Set,d,f=new WeakMap,p=new Set,y=new FinalizationRegistry(P=>p.delete(P)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(P,b){return m?new OffscreenCanvas(P,b):yr("canvas")}function _(P,b,H){let st=1,it=Xt(P);if((it.width>H||it.height>H)&&(st=H/Math.max(it.width,it.height)),st<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let dt=Math.floor(st*it.width),xt=Math.floor(st*it.height);d===void 0&&(d=g(dt,xt));let j=b?g(dt,xt):d;return j.width=dt,j.height=xt,j.getContext("2d").drawImage(P,0,0,dt,xt),Bt("WebGLRenderer: Texture has been resized from ("+it.width+"x"+it.height+") to ("+dt+"x"+xt+")."),j}else return"data"in P&&Bt("WebGLRenderer: Image in DataTexture is too big ("+it.width+"x"+it.height+")."),P;return P}function w(P){return P.type===Ui&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:P.generateMipmaps}function v(P){s.generateMipmap(P)}function T(P){return P.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?s.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function S(P,b,H,st,it,dt=!1){if(P!==null){if(s[P]!==void 0)return s[P];Bt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let xt;st&&(xt=t.get("EXT_texture_norm16"),xt||Bt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let j=b;if(b===s.RED&&(H===s.FLOAT&&(j=s.R32F),H===s.HALF_FLOAT&&(j=s.R16F),H===s.UNSIGNED_BYTE&&(j=s.R8),H===s.UNSIGNED_SHORT&&xt&&(j=xt.R16_EXT),H===s.SHORT&&xt&&(j=xt.R16_SNORM_EXT)),b===s.RED_INTEGER&&(H===s.UNSIGNED_BYTE&&(j=s.R8UI),H===s.UNSIGNED_SHORT&&(j=s.R16UI),H===s.UNSIGNED_INT&&(j=s.R32UI),H===s.BYTE&&(j=s.R8I),H===s.SHORT&&(j=s.R16I),H===s.INT&&(j=s.R32I)),b===s.RG&&(H===s.FLOAT&&(j=s.RG32F),H===s.HALF_FLOAT&&(j=s.RG16F),H===s.UNSIGNED_BYTE&&(j=s.RG8),H===s.UNSIGNED_SHORT&&xt&&(j=xt.RG16_EXT),H===s.SHORT&&xt&&(j=xt.RG16_SNORM_EXT)),b===s.RG_INTEGER&&(H===s.UNSIGNED_BYTE&&(j=s.RG8UI),H===s.UNSIGNED_SHORT&&(j=s.RG16UI),H===s.UNSIGNED_INT&&(j=s.RG32UI),H===s.BYTE&&(j=s.RG8I),H===s.SHORT&&(j=s.RG16I),H===s.INT&&(j=s.RG32I)),b===s.RGB_INTEGER&&(H===s.UNSIGNED_BYTE&&(j=s.RGB8UI),H===s.UNSIGNED_SHORT&&(j=s.RGB16UI),H===s.UNSIGNED_INT&&(j=s.RGB32UI),H===s.BYTE&&(j=s.RGB8I),H===s.SHORT&&(j=s.RGB16I),H===s.INT&&(j=s.RGB32I)),b===s.RGBA_INTEGER&&(H===s.UNSIGNED_BYTE&&(j=s.RGBA8UI),H===s.UNSIGNED_SHORT&&(j=s.RGBA16UI),H===s.UNSIGNED_INT&&(j=s.RGBA32UI),H===s.BYTE&&(j=s.RGBA8I),H===s.SHORT&&(j=s.RGBA16I),H===s.INT&&(j=s.RGBA32I)),b===s.RGB&&(H===s.UNSIGNED_SHORT&&xt&&(j=xt.RGB16_EXT),H===s.SHORT&&xt&&(j=xt.RGB16_SNORM_EXT),H===s.UNSIGNED_INT_5_9_9_9_REV&&(j=s.RGB9_E5),H===s.UNSIGNED_INT_10F_11F_11F_REV&&(j=s.R11F_G11F_B10F)),b===s.RGBA){let Q=dt?xr:ie.getTransfer(it);H===s.FLOAT&&(j=s.RGBA32F),H===s.HALF_FLOAT&&(j=s.RGBA16F),H===s.UNSIGNED_BYTE&&(j=Q===oe?s.SRGB8_ALPHA8:s.RGBA8),H===s.UNSIGNED_SHORT&&xt&&(j=xt.RGBA16_EXT),H===s.SHORT&&xt&&(j=xt.RGBA16_SNORM_EXT),H===s.UNSIGNED_SHORT_4_4_4_4&&(j=s.RGBA4),H===s.UNSIGNED_SHORT_5_5_5_1&&(j=s.RGB5_A1)}return(j===s.R16F||j===s.R32F||j===s.RG16F||j===s.RG32F||j===s.RGBA16F||j===s.RGBA32F)&&t.get("EXT_color_buffer_float"),j}function x(P,b){let H;return P?b===null||b===qi||b===as?H=s.DEPTH24_STENCIL8:b===Ui?H=s.DEPTH32F_STENCIL8:b===qs&&(H=s.DEPTH24_STENCIL8,Bt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):b===null||b===qi||b===as?H=s.DEPTH_COMPONENT24:b===Ui?H=s.DEPTH_COMPONENT32F:b===qs&&(H=s.DEPTH_COMPONENT16),H}function M(P,b){return w(P)===!0||P.isFramebufferTexture&&P.minFilter!==Te&&P.minFilter!==pi?Math.log2(Math.max(b.width,b.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?b.mipmaps.length:1}function I(P){let b=new WeakRef(P);i.get(P).__ref=b,p.add(b),y.register(P,b,b)}function A(P){let b=i.get(P).__ref;b!==void 0&&(p.delete(b),y.unregister(b))}function U(P){N(P.target)}function O(P){k(P.target)}function N(P){P.removeEventListener("dispose",U),A(P),$(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&u.delete(P)}function k(P){P.removeEventListener("dispose",O),A(P),et(P)}function q(){for(let P of p){let b=P.deref();b!==void 0&&(b.isRenderTarget===!0?k(b):N(b))}p.clear(),u.clear()}function $(P){let b=i.get(P);if(b.__webglInit===void 0)return;let H=P.source,st=f.get(H);if(st){let it=st[b.__cacheKey];it.usedTimes--,it.usedTimes===0&&X(P),Object.keys(st).length===0&&f.delete(H)}i.remove(P)}function X(P){let b=i.get(P);s.deleteTexture(b.__webglTexture);let H=P.source,st=f.get(H);delete st[b.__cacheKey],a.memory.textures--}function et(P){let b=i.get(P);b.__depthDisposeCallback&&b.__depthDisposeCallback();let H=P.depthTexture;if(H&&H.renderTarget===P&&N(H),P.isWebGLCubeRenderTarget)for(let it=0;it<6;it++){if(Array.isArray(b.__webglFramebuffer[it]))for(let dt=0;dt<b.__webglFramebuffer[it].length;dt++)s.deleteFramebuffer(b.__webglFramebuffer[it][dt]);else s.deleteFramebuffer(b.__webglFramebuffer[it]);b.__webglDepthbuffer&&s.deleteRenderbuffer(b.__webglDepthbuffer[it])}else{if(Array.isArray(b.__webglFramebuffer))for(let it=0;it<b.__webglFramebuffer.length;it++)s.deleteFramebuffer(b.__webglFramebuffer[it]);else s.deleteFramebuffer(b.__webglFramebuffer);if(b.__webglDepthbuffer&&s.deleteRenderbuffer(b.__webglDepthbuffer),b.__webglMultisampledFramebuffer&&s.deleteFramebuffer(b.__webglMultisampledFramebuffer),b.__webglColorRenderbuffer)for(let it=0;it<b.__webglColorRenderbuffer.length;it++)b.__webglColorRenderbuffer[it]&&s.deleteRenderbuffer(b.__webglColorRenderbuffer[it]);b.__webglDepthRenderbuffer&&s.deleteRenderbuffer(b.__webglDepthRenderbuffer)}let st=P.textures;for(let it=0,dt=st.length;it<dt;it++){let xt=i.get(st[it]);xt.__webglTexture&&(s.deleteTexture(xt.__webglTexture),a.memory.textures--),i.remove(st[it])}i.remove(P)}let Y=0;function tt(){Y=0}function lt(){return Y}function pt(P){Y=P}function Gt(){let P=Y;return P>=n.maxTextures&&Bt("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+n.maxTextures),Y+=1,P}function K(P){let b=[];return b.push(P.wrapS),b.push(P.wrapT),b.push(P.wrapR||0),b.push(P.magFilter),b.push(P.minFilter),b.push(P.anisotropy),b.push(P.internalFormat),b.push(P.format),b.push(P.type),b.push(P.generateMipmaps),b.push(P.mipmapsAutoUpdate),b.push(P.premultiplyAlpha),b.push(P.flipY),b.push(P.unpackAlignment),b.push(P.colorSpace),b.join()}function ht(P,b){let H=i.get(P);if(P.isVideoTexture&&Ge(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&H.__version!==P.version){let st=P.image;if(st===null)Bt("WebGLRenderer: Texture marked for update but no image data found.");else if(st.complete===!1)Bt("WebGLRenderer: Texture marked for update but image is incomplete");else{he(H,P,b);return}}else P.isExternalTexture&&(H.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(s.TEXTURE_2D,H.__webglTexture,s.TEXTURE0+b)}function mt(P,b){let H=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&H.__version!==P.version){he(H,P,b);return}else P.isExternalTexture&&(H.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(s.TEXTURE_2D_ARRAY,H.__webglTexture,s.TEXTURE0+b)}function R(P,b){let H=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&H.__version!==P.version){he(H,P,b);return}e.bindTexture(s.TEXTURE_3D,H.__webglTexture,s.TEXTURE0+b)}function C(P,b){let H=i.get(P);if(P.version>0&&H.__version!==P.version){Ai(H,P,b);return}e.bindTexture(s.TEXTURE_CUBE_MAP,H.__webglTexture,s.TEXTURE0+b)}let W={[In]:s.REPEAT,[en]:s.CLAMP_TO_EDGE,[qa]:s.MIRRORED_REPEAT},At={[Te]:s.NEAREST,[Mo]:s.NEAREST_MIPMAP_NEAREST,[Sc]:s.NEAREST_MIPMAP_LINEAR,[pi]:s.LINEAR,[Iu]:s.LINEAR_MIPMAP_NEAREST,[rs]:s.LINEAR_MIPMAP_LINEAR},ct={[Uu]:s.NEVER,[Lc]:s.ALWAYS,[Fu]:s.LESS,[Pc]:s.LEQUAL,[Ou]:s.EQUAL,[Ic]:s.GEQUAL,[Bu]:s.GREATER,[zu]:s.NOTEQUAL};function Tt(P,b){let H=b.magFilter,st=b.minFilter;if(b.type===Ui&&b.format!==sn&&b.format!==on&&t.has("OES_texture_float_linear")===!1&&((H!==Te||st!==Te&&st!==Mo)&&nn("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),H=Te,st=st!==Te&&st!==pi&&b.mipmaps.length>0?Mo:Te),s.texParameteri(P,s.TEXTURE_WRAP_S,W[b.wrapS]),s.texParameteri(P,s.TEXTURE_WRAP_T,W[b.wrapT]),(P===s.TEXTURE_3D||P===s.TEXTURE_2D_ARRAY)&&s.texParameteri(P,s.TEXTURE_WRAP_R,W[b.wrapR]),s.texParameteri(P,s.TEXTURE_MAG_FILTER,At[H]),s.texParameteri(P,s.TEXTURE_MIN_FILTER,At[st]),b.compareFunction&&(s.texParameteri(P,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(P,s.TEXTURE_COMPARE_FUNC,ct[b.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(b.magFilter===Te||b.minFilter!==Sc&&b.minFilter!==rs||b.type===Ui&&t.has("OES_texture_float_linear")===!1)return;if(b.anisotropy>1||i.get(b).__currentAnisotropy){let it=t.get("EXT_texture_filter_anisotropic");s.texParameterf(P,it.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(b.anisotropy,n.getMaxAnisotropy())),i.get(b).__currentAnisotropy=b.anisotropy}}}function Rt(P,b){let H=!1;P.__webglInit===void 0&&(P.__webglInit=!0,b.addEventListener("dispose",U),I(b));let st=b.source,it=f.get(st);it===void 0&&(it={},f.set(st,it));let dt=K(b);if(dt!==P.__cacheKey){it[dt]===void 0&&(it[dt]={texture:s.createTexture(),usedTimes:0},a.memory.textures++,H=!0),it[dt].usedTimes++;let xt=it[P.__cacheKey];xt!==void 0&&(it[P.__cacheKey].usedTimes--,xt.usedTimes===0&&X(b)),P.__cacheKey=dt,P.__webglTexture=it[dt].texture}return H}function jt(P,b,H){return Math.floor(Math.floor(P/H)/b)}function He(P,b,H,st){let dt=P.updateRanges;if(dt.length===0)e.texSubImage2D(s.TEXTURE_2D,0,0,0,b.width,b.height,H,st,b.data);else{dt.sort((Ct,D)=>Ct.start-D.start);let xt=0;for(let Ct=1;Ct<dt.length;Ct++){let D=dt[xt],J=dt[Ct],rt=D.start+D.count,ut=jt(J.start,b.width,4),vt=jt(D.start,b.width,4);J.start<=rt+1&&ut===vt&&jt(J.start+J.count-1,b.width,4)===ut?D.count=Math.max(D.count,J.start+J.count-D.start):(++xt,dt[xt]=J)}dt.length=xt+1;let j=e.getParameter(s.UNPACK_ROW_LENGTH),Q=e.getParameter(s.UNPACK_SKIP_PIXELS),ft=e.getParameter(s.UNPACK_SKIP_ROWS);e.pixelStorei(s.UNPACK_ROW_LENGTH,b.width);for(let Ct=0,D=dt.length;Ct<D;Ct++){let J=dt[Ct],rt=Math.floor(J.start/4),ut=Math.ceil(J.count/4),vt=rt%b.width,Mt=Math.floor(rt/b.width),Ht=ut,at=1;e.pixelStorei(s.UNPACK_SKIP_PIXELS,vt),e.pixelStorei(s.UNPACK_SKIP_ROWS,Mt),e.texSubImage2D(s.TEXTURE_2D,0,vt,Mt,Ht,at,H,st,b.data)}P.clearUpdateRanges(),e.pixelStorei(s.UNPACK_ROW_LENGTH,j),e.pixelStorei(s.UNPACK_SKIP_PIXELS,Q),e.pixelStorei(s.UNPACK_SKIP_ROWS,ft)}}function he(P,b,H){let st=s.TEXTURE_2D;(b.isDataArrayTexture||b.isCompressedArrayTexture)&&(st=s.TEXTURE_2D_ARRAY),b.isData3DTexture&&(st=s.TEXTURE_3D);let it=Rt(P,b),dt=b.source;e.bindTexture(st,P.__webglTexture,s.TEXTURE0+H);let xt=i.get(dt);if(dt.version!==xt.__version||it===!0){if(e.activeTexture(s.TEXTURE0+H),(typeof ImageBitmap<"u"&&b.image instanceof ImageBitmap)===!1){let at=ie.getPrimaries(ie.workingColorSpace),Yt=b.colorSpace===vn?null:ie.getPrimaries(b.colorSpace),Dt=b.colorSpace===vn||at===Yt?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,b.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Dt)}e.pixelStorei(s.UNPACK_ALIGNMENT,b.unpackAlignment);let Q=_(b.image,!1,n.maxTextureSize);Q=kt(b,Q);let ft=r.convert(b.format,b.colorSpace),Ct=r.convert(b.type),D=S(b.internalFormat,ft,Ct,b.normalized,b.colorSpace,b.isVideoTexture);Tt(st,b);let J,rt=b.mipmaps,ut=b.isVideoTexture!==!0,vt=xt.__version===void 0||it===!0,Mt=dt.dataReady,Ht=M(b,Q);if(b.isDepthTexture)D=x(b.format===on,b.type),vt&&(ut?e.texStorage2D(s.TEXTURE_2D,1,D,Q.width,Q.height):e.texImage2D(s.TEXTURE_2D,0,D,Q.width,Q.height,0,ft,Ct,null));else if(b.isDataTexture)if(rt.length>0){ut&&vt&&e.texStorage2D(s.TEXTURE_2D,Ht,D,rt[0].width,rt[0].height);for(let at=0,Yt=rt.length;at<Yt;at++)J=rt[at],ut?Mt&&e.texSubImage2D(s.TEXTURE_2D,at,0,0,J.width,J.height,ft,Ct,J.data):e.texImage2D(s.TEXTURE_2D,at,D,J.width,J.height,0,ft,Ct,J.data);b.generateMipmaps=!1}else ut?(vt&&e.texStorage2D(s.TEXTURE_2D,Ht,D,Q.width,Q.height),Mt&&He(b,Q,ft,Ct)):e.texImage2D(s.TEXTURE_2D,0,D,Q.width,Q.height,0,ft,Ct,Q.data);else if(b.isCompressedTexture)if(b.isCompressedArrayTexture){ut&&vt&&e.texStorage3D(s.TEXTURE_2D_ARRAY,Ht,D,rt[0].width,rt[0].height,Q.depth);for(let at=0,Yt=rt.length;at<Yt;at++)if(J=rt[at],b.format!==Zi)if(ft!==null)if(ut){if(Mt)if(b.layerUpdates.size>0){let Dt=Hc(J.width,J.height,b.format,b.type);for(let St of b.layerUpdates){let Zt=J.data.subarray(St*Dt/J.data.BYTES_PER_ELEMENT,(St+1)*Dt/J.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,at,0,0,St,J.width,J.height,1,ft,Zt)}}else e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,at,0,0,0,J.width,J.height,Q.depth,ft,J.data)}else e.compressedTexImage3D(s.TEXTURE_2D_ARRAY,at,D,J.width,J.height,Q.depth,0,J.data,0,0);else Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ut?Mt&&e.texSubImage3D(s.TEXTURE_2D_ARRAY,at,0,0,0,J.width,J.height,Q.depth,ft,Ct,J.data):e.texImage3D(s.TEXTURE_2D_ARRAY,at,D,J.width,J.height,Q.depth,0,ft,Ct,J.data);b.layerUpdates.size>0&&b.clearLayerUpdates()}else{ut&&vt&&e.texStorage2D(s.TEXTURE_2D,Ht,D,rt[0].width,rt[0].height);for(let at=0,Yt=rt.length;at<Yt;at++)J=rt[at],b.format!==Zi?ft!==null?ut?Mt&&e.compressedTexSubImage2D(s.TEXTURE_2D,at,0,0,J.width,J.height,ft,J.data):e.compressedTexImage2D(s.TEXTURE_2D,at,D,J.width,J.height,0,J.data):Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ut?Mt&&e.texSubImage2D(s.TEXTURE_2D,at,0,0,J.width,J.height,ft,Ct,J.data):e.texImage2D(s.TEXTURE_2D,at,D,J.width,J.height,0,ft,Ct,J.data)}else if(b.isDataArrayTexture)if(ut){if(vt&&e.texStorage3D(s.TEXTURE_2D_ARRAY,Ht,D,Q.width,Q.height,Q.depth),Mt)if(b.layerUpdates.size>0){let at=Hc(Q.width,Q.height,b.format,b.type);for(let Yt of b.layerUpdates){let Dt=Q.data.subarray(Yt*at/Q.data.BYTES_PER_ELEMENT,(Yt+1)*at/Q.data.BYTES_PER_ELEMENT);e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,Yt,Q.width,Q.height,1,ft,Ct,Dt)}b.clearLayerUpdates()}else e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,Q.width,Q.height,Q.depth,ft,Ct,Q.data)}else e.texImage3D(s.TEXTURE_2D_ARRAY,0,D,Q.width,Q.height,Q.depth,0,ft,Ct,Q.data);else if(b.isData3DTexture)ut?(vt&&e.texStorage3D(s.TEXTURE_3D,Ht,D,Q.width,Q.height,Q.depth),Mt&&e.texSubImage3D(s.TEXTURE_3D,0,0,0,0,Q.width,Q.height,Q.depth,ft,Ct,Q.data)):e.texImage3D(s.TEXTURE_3D,0,D,Q.width,Q.height,Q.depth,0,ft,Ct,Q.data);else if(b.isFramebufferTexture){if(vt)if(ut)e.texStorage2D(s.TEXTURE_2D,Ht,D,Q.width,Q.height);else{let at=Q.width,Yt=Q.height;for(let Dt=0;Dt<Ht;Dt++)e.texImage2D(s.TEXTURE_2D,Dt,D,at,Yt,0,ft,Ct,null),at>>=1,Yt>>=1}}else if(b.isHTMLTexture){if(typeof s.texElementSubImage2D=="function"){let at=s.canvas;if(at.getAttribute("content")!=="drawable"&&at.setAttribute("content","drawable"),Q.hasAttribute("drawable")||Q.setAttribute("drawable",""),Q.parentNode!==at){at.appendChild(Q),u.add(b),at.onpaint=Zt=>{let Ue=Zt.changedElements;for(let Bi of u)Ue.includes(Bi.image)&&(Bi.needsUpdate=!0)},at.requestPaint();return}let Yt;try{Yt=at.getElementImageDefaultSize(Q)}catch(Zt){if(Zt.name!=="InvalidStateError")throw Zt;at.requestPaint();return}let Dt=Math.ceil(Yt.width),St=Math.ceil(Yt.height);if(Dt===0||St===0)return;(vt||P.__width!==Dt||P.__height!==St)&&(e.texImage2D(s.TEXTURE_2D,0,s.RGBA8,Dt,St,0,s.RGBA,s.UNSIGNED_BYTE,null),P.__width=Dt,P.__height=St),s.texElementSubImage2D(s.TEXTURE_2D,0,0,0,Q,{width:Dt,height:St}),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE)}}else if(rt.length>0){if(ut&&vt){let at=Xt(rt[0]);e.texStorage2D(s.TEXTURE_2D,Ht,D,at.width,at.height)}for(let at=0,Yt=rt.length;at<Yt;at++)J=rt[at],ut?Mt&&e.texSubImage2D(s.TEXTURE_2D,at,0,0,ft,Ct,J):e.texImage2D(s.TEXTURE_2D,at,D,ft,Ct,J);b.generateMipmaps=!1}else if(ut){if(vt){let at=Xt(Q);e.texStorage2D(s.TEXTURE_2D,Ht,D,at.width,at.height)}Mt&&e.texSubImage2D(s.TEXTURE_2D,0,0,0,ft,Ct,Q)}else e.texImage2D(s.TEXTURE_2D,0,D,ft,Ct,Q);w(b)&&b.mipmapsAutoUpdate===!0&&v(st),xt.__version=dt.version,b.onUpdate&&b.onUpdate(b)}P.__version=b.version}function Ai(P,b,H){if(b.image.length!==6)return;let st=Rt(P,b),it=b.source;e.bindTexture(s.TEXTURE_CUBE_MAP,P.__webglTexture,s.TEXTURE0+H);let dt=i.get(it);if(it.version!==dt.__version||st===!0){e.activeTexture(s.TEXTURE0+H);let xt=ie.getPrimaries(ie.workingColorSpace),j=b.colorSpace===vn?null:ie.getPrimaries(b.colorSpace),Q=b.colorSpace===vn||xt===j?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,b.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,b.premultiplyAlpha),e.pixelStorei(s.UNPACK_ALIGNMENT,b.unpackAlignment),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Q);let ft=b.isCompressedTexture||b.image[0].isCompressedTexture,Ct=b.image[0]&&b.image[0].isDataTexture,D=[];for(let St=0;St<6;St++)!ft&&!Ct?D[St]=_(b.image[St],!0,n.maxCubemapSize):D[St]=Ct?b.image[St].image:b.image[St],D[St]=kt(b,D[St]);let J=D[0],rt=r.convert(b.format,b.colorSpace),ut=r.convert(b.type),vt=S(b.internalFormat,rt,ut,b.normalized,b.colorSpace),Mt=b.isVideoTexture!==!0,Ht=dt.__version===void 0||st===!0,at=it.dataReady,Yt=M(b,J);Tt(s.TEXTURE_CUBE_MAP,b);let Dt;if(b.isDepthTexture){if(vt=x(b.format===on,b.type),Ht)if(Mt)e.texStorage2D(s.TEXTURE_CUBE_MAP,1,vt,J.width,J.height);else for(let St=0;St<6;St++)e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,0,vt,J.width,J.height,0,rt,ut,null)}else if(ft){Mt&&Ht&&e.texStorage2D(s.TEXTURE_CUBE_MAP,Yt,vt,J.width,J.height);for(let St=0;St<6;St++){Dt=D[St].mipmaps;for(let Zt=0;Zt<Dt.length;Zt++){let Ue=Dt[Zt];b.format!==Zi?rt!==null?Mt?at&&e.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt,0,0,Ue.width,Ue.height,rt,Ue.data):e.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt,vt,Ue.width,Ue.height,0,Ue.data):Bt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Mt?at&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt,0,0,Ue.width,Ue.height,rt,ut,Ue.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt,vt,Ue.width,Ue.height,0,rt,ut,Ue.data)}}}else{if(Dt=b.mipmaps,Mt&&Ht){Dt.length>0&&Yt++;let St=Xt(D[0]);e.texStorage2D(s.TEXTURE_CUBE_MAP,Yt,vt,St.width,St.height)}for(let St=0;St<6;St++)if(Ct){Mt?at&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,0,0,0,D[St].width,D[St].height,rt,ut,D[St].data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,0,vt,D[St].width,D[St].height,0,rt,ut,D[St].data);for(let Zt=0;Zt<Dt.length;Zt++){let Bi=Dt[Zt].image[St].image;Mt?at&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt+1,0,0,Bi.width,Bi.height,rt,ut,Bi.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt+1,vt,Bi.width,Bi.height,0,rt,ut,Bi.data)}}else{Mt?at&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,0,0,0,rt,ut,D[St]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,0,vt,rt,ut,D[St]);for(let Zt=0;Zt<Dt.length;Zt++){let Ue=Dt[Zt];Mt?at&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt+1,0,0,rt,ut,Ue.image[St]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+St,Zt+1,vt,rt,ut,Ue.image[St])}}}w(b)&&b.mipmapsAutoUpdate===!0&&v(s.TEXTURE_CUBE_MAP),dt.__version=it.version,b.onUpdate&&b.onUpdate(b)}P.__version=b.version}function Se(P,b,H,st,it,dt){let xt=r.convert(H.format,H.colorSpace),j=r.convert(H.type),Q=S(H.internalFormat,xt,j,H.normalized,H.colorSpace),ft=i.get(b),Ct=i.get(H);if(Ct.__renderTarget=b,!ft.__hasExternalTextures){let D=Math.max(1,b.width>>dt),J=Math.max(1,b.height>>dt);it===s.TEXTURE_3D||it===s.TEXTURE_2D_ARRAY?e.texImage3D(it,dt,Q,D,J,b.depth,0,xt,j,null):e.texImage2D(it,dt,Q,D,J,0,xt,j,null)}e.bindFramebuffer(s.FRAMEBUFFER,P),gt(b)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,st,it,Ct.__webglTexture,0,we(b)):(it===s.TEXTURE_2D||it>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&it<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,st,it,Ct.__webglTexture,dt),e.bindFramebuffer(s.FRAMEBUFFER,null)}function Oi(P,b,H){if(s.bindRenderbuffer(s.RENDERBUFFER,P),b.depthBuffer){let st=b.depthTexture,it=st&&st.isDepthTexture?st.type:null,dt=x(b.stencilBuffer,it),xt=b.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;gt(b)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,we(b),dt,b.width,b.height):H?s.renderbufferStorageMultisample(s.RENDERBUFFER,we(b),dt,b.width,b.height):s.renderbufferStorage(s.RENDERBUFFER,dt,b.width,b.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,xt,s.RENDERBUFFER,P)}else{let st=b.textures;for(let it=0;it<st.length;it++){let dt=st[it],xt=r.convert(dt.format,dt.colorSpace),j=r.convert(dt.type),Q=S(dt.internalFormat,xt,j,dt.normalized,dt.colorSpace);gt(b)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,we(b),Q,b.width,b.height):H?s.renderbufferStorageMultisample(s.RENDERBUFFER,we(b),Q,b.width,b.height):s.renderbufferStorage(s.RENDERBUFFER,Q,b.width,b.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function Je(P,b,H){let st=b.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(s.FRAMEBUFFER,P),!(b.depthTexture&&b.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let it=i.get(b.depthTexture);it.__renderTarget=b;let dt=st?b.depthTexture.image[0]:b.depthTexture.image;(!it.__webglTexture||dt.width!==b.width||dt.height!==b.height)&&(dt.width=b.width,dt.height=b.height,b.depthTexture.needsUpdate=!0),st?C(b.depthTexture,0):ht(b.depthTexture,0);let xt=it.__webglTexture,j=we(b),Q=st?s.TEXTURE_CUBE_MAP_POSITIVE_X+H:s.TEXTURE_2D,ft=b.depthTexture.format===on?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;if(b.depthTexture.format===sn)gt(b)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,ft,Q,xt,0,j):s.framebufferTexture2D(s.FRAMEBUFFER,ft,Q,xt,0);else if(b.depthTexture.format===on)gt(b)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,ft,Q,xt,0,j):s.framebufferTexture2D(s.FRAMEBUFFER,ft,Q,xt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function Mi(P){let b=i.get(P),H=P.isWebGLCubeRenderTarget===!0;if(b.__boundDepthTexture!==P.depthTexture){let st=P.depthTexture;if(b.__depthDisposeCallback&&b.__depthDisposeCallback(),st){let it=()=>{delete b.__boundDepthTexture,delete b.__depthDisposeCallback,st.removeEventListener("dispose",it)};st.addEventListener("dispose",it),b.__depthDisposeCallback=it}b.__boundDepthTexture=st}if(P.depthTexture&&!b.__autoAllocateDepthBuffer)if(H)for(let st=0;st<6;st++)Je(b.__webglFramebuffer[st],P,st);else P.texture.mipmaps.length>0?Je(b.__webglFramebuffer[0],P,0):Je(b.__webglFramebuffer,P,0);else if(H){b.__webglDepthbuffer=[];for(let st=0;st<6;st++)if(e.bindFramebuffer(s.FRAMEBUFFER,b.__webglFramebuffer[st]),b.__webglDepthbuffer[st]===void 0)b.__webglDepthbuffer[st]=s.createRenderbuffer(),Oi(b.__webglDepthbuffer[st],P,!1);else{let it=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,dt=b.__webglDepthbuffer[st];s.bindRenderbuffer(s.RENDERBUFFER,dt),s.framebufferRenderbuffer(s.FRAMEBUFFER,it,s.RENDERBUFFER,dt)}}else if(P.texture.mipmaps.length>0?e.bindFramebuffer(s.FRAMEBUFFER,b.__webglFramebuffer[0]):e.bindFramebuffer(s.FRAMEBUFFER,b.__webglFramebuffer),b.__webglDepthbuffer===void 0)b.__webglDepthbuffer=s.createRenderbuffer(),Oi(b.__webglDepthbuffer,P,!1);else{let it=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,dt=b.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,dt),s.framebufferRenderbuffer(s.FRAMEBUFFER,it,s.RENDERBUFFER,dt)}e.bindFramebuffer(s.FRAMEBUFFER,null)}function Ri(P,b,H){let st=i.get(P);b!==void 0&&Se(st.__webglFramebuffer,P,P.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),H!==void 0&&Mi(P)}function Ci(P){let b=P.texture,H=i.get(P),st=i.get(b);P.addEventListener("dispose",O),I(P);let it=P.textures,dt=P.isWebGLCubeRenderTarget===!0,xt=it.length>1;if(xt||(st.__webglTexture===void 0&&(st.__webglTexture=s.createTexture()),st.__version=b.version,a.memory.textures++),dt){H.__webglFramebuffer=[];for(let j=0;j<6;j++)if(b.mipmaps.length>0){H.__webglFramebuffer[j]=[];for(let Q=0;Q<b.mipmaps.length;Q++)H.__webglFramebuffer[j][Q]=s.createFramebuffer()}else H.__webglFramebuffer[j]=s.createFramebuffer()}else{if(b.mipmaps.length>0){H.__webglFramebuffer=[];for(let j=0;j<b.mipmaps.length;j++)H.__webglFramebuffer[j]=s.createFramebuffer()}else H.__webglFramebuffer=s.createFramebuffer();if(xt)for(let j=0,Q=it.length;j<Q;j++){let ft=i.get(it[j]);ft.__webglTexture===void 0&&(ft.__webglTexture=s.createTexture(),a.memory.textures++)}if(P.samples>0&&gt(P)===!1){H.__webglMultisampledFramebuffer=s.createFramebuffer(),H.__webglColorRenderbuffer=[],e.bindFramebuffer(s.FRAMEBUFFER,H.__webglMultisampledFramebuffer);for(let j=0;j<it.length;j++){let Q=it[j];H.__webglColorRenderbuffer[j]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,H.__webglColorRenderbuffer[j]);let ft=r.convert(Q.format,Q.colorSpace),Ct=r.convert(Q.type),D=S(Q.internalFormat,ft,Ct,Q.normalized,Q.colorSpace,P.isXRRenderTarget===!0),J=we(P);s.renderbufferStorageMultisample(s.RENDERBUFFER,J,D,P.width,P.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+j,s.RENDERBUFFER,H.__webglColorRenderbuffer[j])}s.bindRenderbuffer(s.RENDERBUFFER,null),P.depthBuffer&&(H.__webglDepthRenderbuffer=s.createRenderbuffer(),Oi(H.__webglDepthRenderbuffer,P,!0)),e.bindFramebuffer(s.FRAMEBUFFER,null)}}if(dt){e.bindTexture(s.TEXTURE_CUBE_MAP,st.__webglTexture),Tt(s.TEXTURE_CUBE_MAP,b);for(let j=0;j<6;j++)if(b.mipmaps.length>0)for(let Q=0;Q<b.mipmaps.length;Q++)Se(H.__webglFramebuffer[j][Q],P,b,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+j,Q);else Se(H.__webglFramebuffer[j],P,b,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+j,0);w(b)?v(s.TEXTURE_CUBE_MAP):b.mipmaps.length>0&&s.texParameteri(s.TEXTURE_CUBE_MAP,s.TEXTURE_MAX_LEVEL,b.mipmaps.length-1),e.unbindTexture()}else if(xt){for(let j=0,Q=it.length;j<Q;j++){let ft=it[j],Ct=i.get(ft),D=s.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(D=P.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(D,Ct.__webglTexture),Tt(D,ft),Se(H.__webglFramebuffer,P,ft,s.COLOR_ATTACHMENT0+j,D,0),w(ft)&&v(D)}e.unbindTexture()}else{let j=s.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(j=P.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(j,st.__webglTexture),Tt(j,b),b.mipmaps.length>0)for(let Q=0;Q<b.mipmaps.length;Q++)Se(H.__webglFramebuffer[Q],P,b,s.COLOR_ATTACHMENT0,j,Q);else Se(H.__webglFramebuffer,P,b,s.COLOR_ATTACHMENT0,j,0);w(b)?v(j):b.mipmaps.length>0&&s.texParameteri(j,s.TEXTURE_MAX_LEVEL,b.mipmaps.length-1),e.unbindTexture()}P.depthBuffer&&Mi(P)}function B(P){let b=P.textures;for(let H=0,st=b.length;H<st;H++){let it=b[H];if(w(it)&&it.mipmapsAutoUpdate===!0){let dt=T(P),xt=i.get(it).__webglTexture;e.bindTexture(dt,xt),v(dt),e.unbindTexture()}}}let Pi=[];function be(P){if(P.samples>0){if(gt(P)===!1){let b=P.textures,H=P.width,st=P.height,it=s.COLOR_BUFFER_BIT,dt=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,xt=i.get(P),j=b.length>1;if(j)for(let ft=0;ft<b.length;ft++)e.bindFramebuffer(s.FRAMEBUFFER,xt.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+ft,s.RENDERBUFFER,null),e.bindFramebuffer(s.FRAMEBUFFER,xt.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+ft,s.TEXTURE_2D,null,0);e.bindFramebuffer(s.READ_FRAMEBUFFER,xt.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?e.bindFramebuffer(s.DRAW_FRAMEBUFFER,xt.__webglFramebuffer[0]):e.bindFramebuffer(s.DRAW_FRAMEBUFFER,xt.__webglFramebuffer);for(let ft=0;ft<b.length;ft++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(it|=s.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(it|=s.STENCIL_BUFFER_BIT)),j){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,xt.__webglColorRenderbuffer[ft]);let Ct=i.get(b[ft]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,Ct,0)}s.blitFramebuffer(0,0,H,st,0,0,H,st,it,s.NEAREST),l===!0&&(Pi.length=0,Pi.push(s.COLOR_ATTACHMENT0+ft),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&Pi.push(dt),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,Pi))}if(e.bindFramebuffer(s.READ_FRAMEBUFFER,null),e.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),j)for(let ft=0;ft<b.length;ft++){e.bindFramebuffer(s.FRAMEBUFFER,xt.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+ft,s.RENDERBUFFER,xt.__webglColorRenderbuffer[ft]);let Ct=i.get(b[ft]).__webglTexture;e.bindFramebuffer(s.FRAMEBUFFER,xt.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+ft,s.TEXTURE_2D,Ct,0)}e.bindFramebuffer(s.DRAW_FRAMEBUFFER,xt.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let b=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[b])}}}function we(P){return Math.min(n.maxSamples,P.samples)}function gt(P){let b=i.get(P);return P.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&b.__useRenderToTexture!==!1}function Ge(P){let b=a.render.frame;h.get(P)!==b&&(h.set(P,b),P.update())}function kt(P,b){let H=P.colorSpace,st=P.format,it=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||H!==gr&&H!==vn&&(ie.getTransfer(H)===oe?(st!==Zi||it!==vi)&&Bt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ot("WebGLTextures: Unsupported texture color space:",H)),b}function Xt(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=Gt,this.resetTextureUnits=tt,this.getTextureUnits=lt,this.setTextureUnits=pt,this.setTexture2D=ht,this.setTexture2DArray=mt,this.setTexture3D=R,this.setTextureCube=C,this.rebindTextures=Ri,this.setupRenderTarget=Ci,this.updateRenderTargetMipmap=B,this.updateMultisampleRenderTarget=be,this.setupDepthRenderbuffer=Mi,this.setupFrameBufferTexture=Se,this.useMultisampledRTT=gt,this.dispose=q}function Cx(s,t){function e(i,n=vn){let r,a=ie.getTransfer(n);if(i===vi)return s.UNSIGNED_BYTE;if(i===bo)return s.UNSIGNED_SHORT_4_4_4_4;if(i===wo)return s.UNSIGNED_SHORT_5_5_5_1;if(i===Ec)return s.UNSIGNED_INT_5_9_9_9_REV;if(i===Tc)return s.UNSIGNED_INT_10F_11F_11F_REV;if(i===bc)return s.BYTE;if(i===wc)return s.SHORT;if(i===qs)return s.UNSIGNED_SHORT;if(i===So)return s.INT;if(i===qi)return s.UNSIGNED_INT;if(i===Ui)return s.FLOAT;if(i===Yi)return s.HALF_FLOAT;if(i===Ac)return s.ALPHA;if(i===Rc)return s.RGB;if(i===Zi)return s.RGBA;if(i===sn)return s.DEPTH_COMPONENT;if(i===on)return s.DEPTH_STENCIL;if(i===Cc)return s.RED;if(i===Eo)return s.RED_INTEGER;if(i===Hn)return s.RG;if(i===To)return s.RG_INTEGER;if(i===Ao)return s.RGBA_INTEGER;if(i===Hr||i===Gr||i===Vr||i===Wr)if(a===oe)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===Hr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Gr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Vr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===Wr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===Hr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Gr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Vr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===Wr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Ro||i===Co||i===Po||i===Io)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Ro)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Co)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Po)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Io)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Lo||i===Do||i===No||i===Uo||i===Fo||i===Xr||i===Oo)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Lo||i===Do)return a===oe?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===No)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Uo)return r.COMPRESSED_R11_EAC;if(i===Fo)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Xr)return r.COMPRESSED_RG11_EAC;if(i===Oo)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Bo||i===zo||i===ko||i===Ho||i===Go||i===Vo||i===Wo||i===Xo||i===qo||i===Yo||i===Zo||i===$o||i===Ko||i===Jo)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Bo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===zo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===ko)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Ho)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Go)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Vo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Wo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Xo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===qo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Yo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Zo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===$o)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ko)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Jo)return a===oe?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===jo||i===Qo||i===tl)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===jo)return a===oe?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Qo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===tl)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===el||i===il||i===qr||i===nl)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===el)return r.COMPRESSED_RED_RGTC1_EXT;if(i===il)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===qr)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===nl)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===as?s.UNSIGNED_INT_24_8:s[i]!==void 0?s[i]:null}return{convert:e}}var Px=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Ix=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,ih=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new Ir(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new _i({vertexShader:Px,fragmentShader:Ix,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new ot(new Be(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},nh=class extends rn{constructor(t,e){super();let i=this,n=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,d=null,f=null,p=null,y=typeof XRWebGLBinding<"u",m=new ih,g={},_=e.getContextAttributes(),w=null,v=null,T=[],S=[],x=new Ft,M=null,I=null,A=new li;A.viewport=new xe;let U=new li;U.viewport=new xe;let O=[A,U],N=new yo,k=null,q=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(K){let ht=T[K];return ht===void 0&&(ht=new Ns,T[K]=ht),ht.getTargetRaySpace()},this.getControllerGrip=function(K){let ht=T[K];return ht===void 0&&(ht=new Ns,T[K]=ht),ht.getGripSpace()},this.getHand=function(K){let ht=T[K];return ht===void 0&&(ht=new Ns,T[K]=ht),ht.getHandSpace()};function $(K){let ht=S.indexOf(K.inputSource);if(ht===-1)return;let mt=T[ht];mt!==void 0&&(mt.update(K.inputSource,K.frame,c||a),mt.dispatchEvent({type:K.type,data:K.inputSource}))}function X(){n.removeEventListener("select",$),n.removeEventListener("selectstart",$),n.removeEventListener("selectend",$),n.removeEventListener("squeeze",$),n.removeEventListener("squeezestart",$),n.removeEventListener("squeezeend",$),n.removeEventListener("end",X),n.removeEventListener("inputsourceschange",et);for(let K=0;K<T.length;K++){let ht=S[K];ht!==null&&(S[K]=null,T[K].disconnect(ht))}k=null,q=null,m.reset();for(let K in g)delete g[K];if(t.setRenderTarget(w),f=null,d=null,u=null,n=null,v=null,Gt.stop(),i.isPresenting=!1,t.setPixelRatio(M),t.setSize(x.width,x.height,!1),I!==null){let K=I.camera;K.fov=I.fov,K.zoom=I.zoom,K.updateProjectionMatrix(),I=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(K){r=K,i.isPresenting===!0&&Bt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(K){o=K,i.isPresenting===!0&&Bt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(K){c=K},this.getBaseLayer=function(){return d!==null?d:f},this.getBinding=function(){return u===null&&y&&(u=new XRWebGLBinding(n,e)),u},this.getFrame=function(){return p},this.getSession=function(){return n},this.setSession=async function(K){if(n=K,n!==null){if(w=t.getRenderTarget(),n.addEventListener("select",$),n.addEventListener("selectstart",$),n.addEventListener("selectend",$),n.addEventListener("squeeze",$),n.addEventListener("squeezestart",$),n.addEventListener("squeezeend",$),n.addEventListener("end",X),n.addEventListener("inputsourceschange",et),_.xrCompatible!==!0&&await e.makeXRCompatible(),M=t.getPixelRatio(),t.getSize(x),y&&"createProjectionLayer"in XRWebGLBinding.prototype){let mt=null,R=null,C=null;_.depth&&(C=_.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,mt=_.stencil?on:sn,R=_.stencil?as:qi);let W={colorFormat:e.RGBA8,depthFormat:C,scaleFactor:r};u=this.getBinding(),d=u.createProjectionLayer(W),n.updateRenderState({layers:[d]}),t.setPixelRatio(1),t.setSize(d.textureWidth,d.textureHeight,!1),v=new wi(d.textureWidth,d.textureHeight,{format:Zi,type:vi,depthTexture:new yn(d.textureWidth,d.textureHeight,R,void 0,void 0,void 0,void 0,void 0,void 0,mt),stencilBuffer:_.stencil,colorSpace:t.outputColorSpace,samples:_.antialias?4:0,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1,storeMultisampledDepthBuffer:d.ignoreDepthValues===!1,storeMultisampledStencilBuffer:d.ignoreDepthValues===!1})}else{let mt={antialias:_.antialias,alpha:!0,depth:_.depth,stencil:_.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(n,e,mt),n.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),v=new wi(f.framebufferWidth,f.framebufferHeight,{format:Zi,type:vi,colorSpace:t.outputColorSpace,stencilBuffer:_.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}v.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await n.requestReferenceSpace(o),Gt.setContext(n),Gt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(n!==null)return n.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function et(K){for(let ht=0;ht<K.removed.length;ht++){let mt=K.removed[ht],R=S.indexOf(mt);R>=0&&(S[R]=null,T[R].disconnect(mt))}for(let ht=0;ht<K.added.length;ht++){let mt=K.added[ht],R=S.indexOf(mt);if(R===-1){for(let W=0;W<T.length;W++)if(W>=S.length){S.push(mt),R=W;break}else if(S[W]===null){S[W]=mt,R=W;break}if(R===-1)break}let C=T[R];C&&C.connect(mt)}}function Y(K,ht){ht===null?K.matrixWorld.copy(K.matrix):K.matrixWorld.multiplyMatrices(ht.matrixWorld,K.matrix),K.matrixWorldInverse.copy(K.matrixWorld).invert()}this.updateCamera=function(K){if(n===null)return;let ht=K.near,mt=K.far;m.texture!==null&&(m.depthNear>0&&(ht=m.depthNear),m.depthFar>0&&(mt=m.depthFar)),N.near=U.near=A.near=ht,N.far=U.far=A.far=mt,(k!==N.near||q!==N.far)&&(n.updateRenderState({depthNear:N.near,depthFar:N.far}),k=N.near,q=N.far),N.layers.mask=K.layers.mask|6,A.layers.mask=N.layers.mask&-5,U.layers.mask=N.layers.mask&-3;let R=K.parent,C=N.cameras;Y(N,R);for(let W=0;W<C.length;W++)Y(C[W],R);N.projectionMatrix.copy(A.projectionMatrix),N.projectionMatrixInverse.copy(A.projectionMatrixInverse),I===null&&K.isPerspectiveCamera&&(I={camera:K,fov:K.fov,zoom:K.zoom}),tt(K,N,R)};function tt(K,ht,mt){mt===null?K.matrix.copy(ht.matrixWorld):(K.matrix.copy(mt.matrixWorld),K.matrix.invert(),K.matrix.multiply(ht.matrixWorld)),K.matrix.decompose(K.position,K.quaternion,K.scale),K.updateMatrixWorld(!0),K.projectionMatrix.copy(ht.projectionMatrix),K.projectionMatrixInverse.copy(ht.projectionMatrixInverse),K.isPerspectiveCamera&&(K.fov=Ls*2*Math.atan(1/K.projectionMatrix.elements[5]),K.zoom=1)}this.getCamera=function(){return N},this.getFoveation=function(){if(!(d===null&&f===null))return l},this.setFoveation=function(K){l=K,d!==null&&(d.fixedFoveation=K),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=K)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(N)},this.getCameraTexture=function(K){return g[K]};let lt=null;function pt(K,ht){if(h=ht.getViewerPose(c||a),p=ht,h!==null){let mt=h.views;f!==null&&(t.setRenderTargetFramebuffer(v,f.framebuffer),t.setRenderTarget(v));let R=!1;mt.length!==N.cameras.length&&(N.cameras.length=0,R=!0);for(let ct=0;ct<mt.length;ct++){let Tt=mt[ct],Rt=null;if(f!==null)Rt=f.getViewport(Tt);else{let He=u.getViewSubImage(d,Tt);Rt=He.viewport,ct===0&&(t.setRenderTargetTextures(v,He.colorTexture,He.depthStencilTexture),t.setRenderTarget(v))}let jt=O[ct];jt===void 0&&(jt=new li,jt.layers.enable(ct),jt.viewport=new xe,O[ct]=jt),jt.matrix.fromArray(Tt.transform.matrix),jt.matrix.decompose(jt.position,jt.quaternion,jt.scale),jt.projectionMatrix.fromArray(Tt.projectionMatrix),jt.projectionMatrixInverse.copy(jt.projectionMatrix).invert(),jt.viewport.set(Rt.x,Rt.y,Rt.width,Rt.height),ct===0&&(N.matrix.copy(jt.matrix),N.matrix.decompose(N.position,N.quaternion,N.scale)),R===!0&&N.cameras.push(jt)}let C=n.enabledFeatures;if(C&&C.includes("depth-sensing")&&n.depthUsage=="gpu-optimized"&&y){u=i.getBinding();let ct=u.getDepthInformation(mt[0]);ct&&ct.isValid&&ct.texture&&m.init(ct,n.renderState)}if(C&&C.includes("camera-access")&&y){t.state.unbindTexture(),u=i.getBinding();for(let ct=0;ct<mt.length;ct++){let Tt=mt[ct].camera;if(Tt){let Rt=g[Tt];Rt||(Rt=new Ir,g[Tt]=Rt);let jt=u.getCameraImage(Tt);Rt.sourceTexture=jt}}}}for(let mt=0;mt<T.length;mt++){let R=S[mt],C=T[mt];R!==null&&C!==void 0&&C.update(R,ht,c||a)}lt&&lt(K,ht),ht.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:ht}),p=null}let Gt=new gd;Gt.setAnimationLoop(pt),this.setAnimationLoop=function(K){lt=K},this.dispose=function(){}}},Lx=new pe,Td=new Wt;Td.set(-1,0,0,0,1,0,0,0,1);function Dx(s,t){function e(m,g){m.matrixAutoUpdate===!0&&m.updateMatrix(),g.value.copy(m.matrix)}function i(m,g){g.color.getRGB(m.fogColor.value,Bc(s)),g.isFog?(m.fogNear.value=g.near,m.fogFar.value=g.far):g.isFogExp2&&(m.fogDensity.value=g.density)}function n(m,g,_,w,v){g.isNodeMaterial?g.uniformsNeedUpdate=!1:g.isMeshBasicMaterial?r(m,g):g.isMeshLambertMaterial?(r(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshToonMaterial?(r(m,g),u(m,g)):g.isMeshPhongMaterial?(r(m,g),h(m,g),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)):g.isMeshStandardMaterial?(r(m,g),d(m,g),g.isMeshPhysicalMaterial&&f(m,g,v)):g.isMeshMatcapMaterial?(r(m,g),p(m,g)):g.isMeshDepthMaterial?r(m,g):g.isMeshDistanceMaterial?(r(m,g),y(m,g)):g.isMeshNormalMaterial?r(m,g):g.isLineBasicMaterial?(a(m,g),g.isLineDashedMaterial&&o(m,g)):g.isPointsMaterial?l(m,g,_,w):g.isSpriteMaterial?c(m,g):g.isShadowMaterial?(m.color.value.copy(g.color),m.opacity.value=g.opacity):g.isShaderMaterial&&(g.uniformsNeedUpdate=!1)}function r(m,g){m.opacity.value=g.opacity,g.color&&m.diffuse.value.copy(g.color),g.emissive&&m.emissive.value.copy(g.emissive).multiplyScalar(g.emissiveIntensity),g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.bumpMap&&(m.bumpMap.value=g.bumpMap,e(g.bumpMap,m.bumpMapTransform),m.bumpScale.value=g.bumpScale,g.side===ti&&(m.bumpScale.value*=-1)),g.normalMap&&(m.normalMap.value=g.normalMap,e(g.normalMap,m.normalMapTransform),m.normalScale.value.copy(g.normalScale),g.side===ti&&m.normalScale.value.negate()),g.displacementMap&&(m.displacementMap.value=g.displacementMap,e(g.displacementMap,m.displacementMapTransform),m.displacementScale.value=g.displacementScale,m.displacementBias.value=g.displacementBias),g.emissiveMap&&(m.emissiveMap.value=g.emissiveMap,e(g.emissiveMap,m.emissiveMapTransform)),g.specularMap&&(m.specularMap.value=g.specularMap,e(g.specularMap,m.specularMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest);let _=t.get(g),w=_.envMap,v=_.envMapRotation;w&&(m.envMap.value=w,m.envMapRotation.value.setFromMatrix4(Lx.makeRotationFromEuler(v)).transpose(),w.isCubeTexture&&w.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(Td),m.reflectivity.value=g.reflectivity,m.ior.value=g.ior,m.refractionRatio.value=g.refractionRatio),g.lightMap&&(m.lightMap.value=g.lightMap,m.lightMapIntensity.value=g.lightMapIntensity,e(g.lightMap,m.lightMapTransform)),g.aoMap&&(m.aoMap.value=g.aoMap,m.aoMapIntensity.value=g.aoMapIntensity,e(g.aoMap,m.aoMapTransform))}function a(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform))}function o(m,g){m.dashSize.value=g.dashSize,m.totalSize.value=g.dashSize+g.gapSize,m.scale.value=g.scale}function l(m,g,_,w){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.size.value=g.size*_,m.scale.value=w*.5,g.map&&(m.map.value=g.map,e(g.map,m.uvTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function c(m,g){m.diffuse.value.copy(g.color),m.opacity.value=g.opacity,m.rotation.value=g.rotation,g.map&&(m.map.value=g.map,e(g.map,m.mapTransform)),g.alphaMap&&(m.alphaMap.value=g.alphaMap,e(g.alphaMap,m.alphaMapTransform)),g.alphaTest>0&&(m.alphaTest.value=g.alphaTest)}function h(m,g){m.specular.value.copy(g.specular),m.shininess.value=Math.max(g.shininess,1e-4)}function u(m,g){g.gradientMap&&(m.gradientMap.value=g.gradientMap)}function d(m,g){m.metalness.value=g.metalness,g.metalnessMap&&(m.metalnessMap.value=g.metalnessMap,e(g.metalnessMap,m.metalnessMapTransform)),m.roughness.value=g.roughness,g.roughnessMap&&(m.roughnessMap.value=g.roughnessMap,e(g.roughnessMap,m.roughnessMapTransform)),g.envMap&&(m.envMapIntensity.value=g.envMapIntensity)}function f(m,g,_){m.ior.value=g.ior,g.diffuseRoughness>0&&(m.diffuseRoughness.value=g.diffuseRoughness,g.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=g.diffuseRoughnessMap,e(g.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),g.sheen>0&&(m.sheenColor.value.copy(g.sheenColor).multiplyScalar(g.sheen),m.sheenRoughness.value=g.sheenRoughness,g.sheenColorMap&&(m.sheenColorMap.value=g.sheenColorMap,e(g.sheenColorMap,m.sheenColorMapTransform)),g.sheenRoughnessMap&&(m.sheenRoughnessMap.value=g.sheenRoughnessMap,e(g.sheenRoughnessMap,m.sheenRoughnessMapTransform))),g.clearcoat>0&&(m.clearcoat.value=g.clearcoat,m.clearcoatRoughness.value=g.clearcoatRoughness,g.clearcoatMap&&(m.clearcoatMap.value=g.clearcoatMap,e(g.clearcoatMap,m.clearcoatMapTransform)),g.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=g.clearcoatRoughnessMap,e(g.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),g.clearcoatNormalMap&&(m.clearcoatNormalMap.value=g.clearcoatNormalMap,e(g.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(g.clearcoatNormalScale),g.side===ti&&m.clearcoatNormalScale.value.negate())),g.dispersion>0&&(m.dispersion.value=g.dispersion),g.retroreflectivity>0&&(m.retroreflectivity.value=g.retroreflectivity),g.iridescence>0&&(m.iridescence.value=g.iridescence,m.iridescenceIOR.value=g.iridescenceIOR,m.iridescenceThicknessMinimum.value=g.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=g.iridescenceThicknessMaximum,g.iridescenceMap&&(m.iridescenceMap.value=g.iridescenceMap,e(g.iridescenceMap,m.iridescenceMapTransform)),g.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=g.iridescenceThicknessMap,e(g.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),g.transmission>0&&(m.transmission.value=g.transmission,m.transmissionSamplerMap.value=_.texture,m.transmissionSamplerSize.value.set(_.width,_.height),g.transmissionMap&&(m.transmissionMap.value=g.transmissionMap,e(g.transmissionMap,m.transmissionMapTransform)),m.thickness.value=g.thickness,g.thicknessMap&&(m.thicknessMap.value=g.thicknessMap,e(g.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=g.attenuationDistance,m.attenuationColor.value.copy(g.attenuationColor)),g.anisotropy>0&&(m.anisotropyVector.value.set(g.anisotropy*Math.cos(g.anisotropyRotation),g.anisotropy*Math.sin(g.anisotropyRotation)),g.anisotropyMap&&(m.anisotropyMap.value=g.anisotropyMap,e(g.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=g.specularIntensity,m.specularColor.value.copy(g.specularColor),g.specularColorMap&&(m.specularColorMap.value=g.specularColorMap,e(g.specularColorMap,m.specularColorMapTransform)),g.specularIntensityMap&&(m.specularIntensityMap.value=g.specularIntensityMap,e(g.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,g){g.matcap&&(m.matcap.value=g.matcap)}function y(m,g){let _=t.get(g).light;m.referencePosition.value.setFromMatrixPosition(_.matrixWorld),m.nearDistance.value=_.shadow.camera.near,m.farDistance.value=_.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:n}}function Nx(s,t,e,i){let n={},r={};function a(_,w){let v=w.program;i.uniformBlockBinding(_,v,n[_.id])}function o(_,w){let v=n[_.id];v===void 0&&(p(_),v=l(_),n[_.id]=v,_.addEventListener("dispose",m));let T=w.program;i.updateUBOMapping(_,T);let S=t.render.frame;r[_.id]!==S&&(c(_),r[_.id]=S)}function l(_){let w=s.createBuffer(),v=_.__size,T=_.usage;return s.bindBuffer(s.UNIFORM_BUFFER,w),s.bufferData(s.UNIFORM_BUFFER,v,T),s.bindBuffer(s.UNIFORM_BUFFER,null),w}function c(_){let w=n[_.id],v=_.uniforms,T=_.__cache;s.bindBuffer(s.UNIFORM_BUFFER,w);for(let S=0,x=v.length;S<x;S++){let M=v[S];if(Array.isArray(M))for(let I=0,A=M.length;I<A;I++)h(M[I],S,I,T);else h(M,S,0,T)}s.bindBuffer(s.UNIFORM_BUFFER,null)}function h(_,w,v,T){if(d(_,w,v,T)===!0){let S=_.__offset,x=_.value;if(Array.isArray(x)){let M=0;for(let I=0;I<x.length;I++){let A=x[I],U=y(A,!0);u(A,_.__data,M),M+=U.storage/Float32Array.BYTES_PER_ELEMENT}}else u(x,_.__data,0);s.bufferSubData(s.UNIFORM_BUFFER,S,_.__data)}}function u(_,w,v){typeof _=="number"||typeof _=="boolean"?w[v]=_:_.isMatrix3?(w[v]=_.elements[0],w[v+1]=_.elements[1],w[v+2]=_.elements[2],w[v+3]=0,w[v+4]=_.elements[3],w[v+5]=_.elements[4],w[v+6]=_.elements[5],w[v+7]=0,w[v+8]=_.elements[6],w[v+9]=_.elements[7],w[v+10]=_.elements[8],w[v+11]=0):ArrayBuffer.isView(_)?w.set(_.subarray(0,w.length-v),v):_.toArray(w,v)}function d(_,w,v,T){let S=_.value,x=w+"_"+v;if(Array.isArray(S)){T[x]===void 0&&(T[x]=[]);let M=T[x],I=!1;for(let A=0;A<S.length;A++)f(S[A],M,A)===!0&&(I=!0);return I}return f(S,T,x)}function f(_,w,v){if(w[v]===void 0)return typeof _=="number"||typeof _=="boolean"?w[v]=_:ArrayBuffer.isView(_)?w[v]=_.slice():w[v]=_.clone(),!0;{let T=w[v];if(typeof _=="number"||typeof _=="boolean"){if(T!==_)return w[v]=_,!0}else{if(ArrayBuffer.isView(_))return!0;if(T.equals(_)===!1)return T.copy(_),!0}}return!1}function p(_){let w=_.uniforms,v=0,T=16;for(let x=0,M=w.length;x<M;x++){let I=Array.isArray(w[x])?w[x]:[w[x]];for(let A=0,U=I.length;A<U;A++){let O=I[A],N=Array.isArray(O.value)?O.value:[O.value],k=Array.isArray(w[x])||Array.isArray(O.value),q=v;for(let X=0,et=N.length;X<et;X++){let Y=N[X],tt=y(Y,k),lt=v%T,pt=lt%tt.boundary,Gt=lt+pt;v+=pt,Gt!==0&&T-Gt<tt.storage&&(v+=T-Gt),X===0&&(q=v),v+=tt.storage}let $=O.type==="int"?Int32Array:O.type==="uint"?Uint32Array:Float32Array;O.__data=new $((v-q)/Float32Array.BYTES_PER_ELEMENT),O.__offset=q}}let S=v%T;return S>0&&(v+=T-S),_.__size=v,_.__cache={},this}function y(_,w){let v={boundary:0,storage:0};return typeof _=="number"||typeof _=="boolean"?(v.boundary=4,v.storage=4):_.isVector2?(v.boundary=8,v.storage=8):_.isVector3||_.isColor?(v.boundary=16,v.storage=12):_.isVector4?(v.boundary=16,v.storage=16):_.isMatrix3?(v.boundary=16,v.storage=48):_.isMatrix4?(v.boundary=16,v.storage=64):_.isTexture?Bt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(_)?(v.boundary=16,v.storage=_.byteLength):Bt("WebGLRenderer: Unsupported uniform value type.",_),w===!0&&(v.boundary=16,v.storage=Math.ceil(v.storage/16)*16),v}function m(_){let w=_.target;w.removeEventListener("dispose",m),s.deleteBuffer(n[w.id]),delete n[w.id],delete r[w.id]}function g(){for(let _ in n)s.deleteBuffer(n[_]);n={},r={}}return{bind:a,update:o,dispose:g}}var Ux=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),ln=null;function Fx(){return ln===null&&(ln=new ja(Ux,16,16,Hn,Yi),ln.name="DFG_LUT",ln.minFilter=pi,ln.magFilter=pi,ln.wrapS=en,ln.wrapT=en,ln.generateMipmaps=!1,ln.needsUpdate=!0),ln}var hl=class{constructor(t={}){let{canvas:e=ku(),context:i=null,depth:n=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:d=!1,outputBufferType:f=vi}=t;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=a;let y=f,m=new Set([Ao,To,Eo]),g=new Set([vi,qi,qs,as,bo,wo]),_=new Uint32Array(4),w=new Int32Array(4),v={textures:[],min:[],max:[],resolution:[],intensity:[]},T=null,S=null,x=[],M=[],I=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=an,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let A=this,U=!1,O=null,N=null,k=null,q=null;this._outputColorSpace=je;let $=0,X=0,et=null,Y=-1,tt=null,lt=new xe,pt=new xe,Gt=null,K=new Ut(0),ht=0,mt=e.width,R=e.height,C=1,W=null,At=null,ct=new xe(0,0,mt,R),Tt=new xe(0,0,mt,R),Rt=!1,jt=new Nn,He=new Qa,he=!1,Ai=!1,Se=new pe,Oi=new L,Je=new xe,Mi={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ri=!1;function Ci(){return et===null?C:1}let B=i;function Pi(E,F){return e.getContext(E,F)}let be,we,gt,Ge,kt,Xt,P,b,H,st,it,dt,xt,j,Q,ft,Ct,D,J,rt,ut,vt,Mt;try{let E={alpha:!0,depth:n,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",Yt,!1),e.addEventListener("webglcontextrestored",Dt,!1),e.addEventListener("webglcontextcreationerror",St,!1),B===null){let F="webgl2";if(B=Pi(F,E),B===null)throw Pi(F)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Ht()}catch(E){throw e.removeEventListener("webglcontextlost",Yt,!1),e.removeEventListener("webglcontextrestored",Dt,!1),e.removeEventListener("webglcontextcreationerror",St,!1),Ot("WebGLRenderer: "+E.message),E}function Ht(){be=new Ym(B),be.init(),ut=new Cx(B,be),we=new Fm(B,be,t,ut),gt=new Ax(B,be),we.reversedDepthBuffer&&d&&gt.buffers.depth.setReversed(!0),N=B.createFramebuffer(),k=B.createFramebuffer(),q=B.createFramebuffer(),Ge=new Km(B),kt=new fx,Xt=new Rx(B,be,gt,kt,we,ut,Ge),P=new qm(A),b=new $f(B),vt=new Nm(B,b),H=new Zm(B,b,Ge,vt),st=new jm(B,H,b,vt,Ge),D=new Jm(B,we,Xt),Q=new Om(kt),it=new dx(A,P,be,we,vt,Q),dt=new Dx(A,kt),xt=new mx,j=new Mx(be),Ct=new Dm(A,P,gt,st,p,l),ft=new Tx(A,st,we),Mt=new Nx(B,Ge,we,gt),J=new Um(B,be,Ge),rt=new $m(B,be,Ge),Ge.programs=it.programs,A.capabilities=we,A.extensions=be,A.properties=kt,A.renderLists=xt,A.shadowMap=ft,A.state=gt,A.info=Ge}y!==vi&&(I=new tg(y,e.width,e.height,o,n,r));let at=new nh(A,B);this.xr=at,this.getContext=function(){return B},this.getContextAttributes=function(){return B.getContextAttributes()},this.forceContextLoss=function(){let E=be.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=be.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return C},this.setPixelRatio=function(E){E===void 0||E===C||(C=E,this.setSize(mt,R,!1))},this.getSize=function(E){return E.set(mt,R)},this.setSize=function(E,F,Z=!0){if(at.isPresenting){Bt("WebGLRenderer: Can't change size while VR device is presenting.");return}mt=E,R=F,e.width=Math.floor(E*C),e.height=Math.floor(F*C),Z===!0&&(e.style.width=E+"px",e.style.height=F+"px"),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,E,F)},this.getDrawingBufferSize=function(E){return E.set(mt*C,R*C).floor()},this.setDrawingBufferSize=function(E,F,Z){mt=E,R=F,C=Z,e.width=Math.floor(E*Z),e.height=Math.floor(F*Z),I!==null&&I.setSize(e.width,e.height),this.setViewport(0,0,E,F)},this.setEffects=function(E){if(y===vi){Ot("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(E){for(let F=0;F<E.length;F++)if(E[F].isOutputPass===!0){Bt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}I.setEffects(E||[])},this.getCurrentViewport=function(E){return E.copy(lt)},this.getViewport=function(E){return E.copy(ct)},this.setViewport=function(E,F,Z,G){E.isVector4?ct.set(E.x,E.y,E.z,E.w):ct.set(E,F,Z,G),gt.viewport(lt.copy(ct).multiplyScalar(Ci()).round())},this.getScissor=function(E){return E.copy(Tt)},this.setScissor=function(E,F,Z,G){E.isVector4?Tt.set(E.x,E.y,E.z,E.w):Tt.set(E,F,Z,G),gt.scissor(pt.copy(Tt).multiplyScalar(Ci()).round())},this.getScissorTest=function(){return Rt},this.setScissorTest=function(E){gt.setScissorTest(Rt=E)},this.setOpaqueSort=function(E){W=E},this.setTransparentSort=function(E){At=E},this.getClearColor=function(E){return E.copy(Ct.getClearColor())},this.setClearColor=function(){Ct.setClearColor(...arguments)},this.getClearAlpha=function(){return Ct.getClearAlpha()},this.setClearAlpha=function(){Ct.setClearAlpha(...arguments)},this.clear=function(E=!0,F=!0,Z=!0){let G=0;if(E){let V=!1;if(et!==null){let yt=et.texture.format;V=m.has(yt)}if(V){let yt=et.texture.type,Pt=g.has(yt),_t=Ct.getClearColor(),Et=Ct.getClearAlpha(),Nt=_t.r,Vt=_t.g,ee=_t.b;Pt?(_[0]=Nt,_[1]=Vt,_[2]=ee,_[3]=Et,B.clearBufferuiv(B.COLOR,0,_)):(w[0]=Nt,w[1]=Vt,w[2]=ee,w[3]=Et,B.clearBufferiv(B.COLOR,0,w))}else G|=B.COLOR_BUFFER_BIT}F&&(G|=B.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Z&&(G|=B.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),G!==0&&B.clear(G)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(E){E.setRenderer(this),O=E},this.dispose=function(){e.removeEventListener("webglcontextlost",Yt,!1),e.removeEventListener("webglcontextrestored",Dt,!1),e.removeEventListener("webglcontextcreationerror",St,!1),I!==null&&I.dispose(),Ct.dispose(),xt.dispose(),j.dispose(),Xt.dispose(),kt.dispose(),P.dispose(),st.dispose(),H.dispose(),vt.dispose(),Mt.dispose(),it.dispose(),at.dispose(),at.removeEventListener("sessionstart",yh),at.removeEventListener("sessionend",_h),Yn.stop()};function Yt(E){E.preventDefault(),_r("WebGLRenderer: Context Lost."),U=!0}function Dt(){_r("WebGLRenderer: Context Restored."),U=!1;let E=Ge.autoReset,F=ft.enabled,Z=ft.autoUpdate,G=ft.needsUpdate,V=ft.type;Ht(),Ge.autoReset=E,ft.enabled=F,ft.autoUpdate=Z,ft.needsUpdate=G,ft.type=V}function St(E){Ot("WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function Zt(E){let F=E.target;F.removeEventListener("dispose",Zt),Ue(F)}function Ue(E){Bi(E),kt.remove(E)}function Bi(E){let F=kt.get(E).programs;F!==void 0&&(F.forEach(function(Z){it.releaseProgram(Z)}),(E.isShaderMaterial||E.isNodeMaterial)&&it.releaseShaderCache(E))}this.renderBufferDirect=function(E,F,Z,G,V,yt){F===null&&(F=Mi);let Pt=V.isMesh&&V.matrixWorld.determinantAffine()<0,_t=Yd(E,F,Z,G,V);gt.setMaterial(G,Pt);let Et=Z.index,Nt=1;if(G.wireframe===!0){if(Et=H.getWireframeAttribute(Z),Et===void 0)return;Nt=2}let Vt=Z.drawRange,ee=Z.attributes.position,Lt=Vt.start*Nt,Qt=(Vt.start+Vt.count)*Nt;yt!==null&&(Lt=Math.max(Lt,yt.start*Nt),Qt=Math.min(Qt,(yt.start+yt.count)*Nt)),Et!==null?(Lt=Math.max(Lt,0),Qt=Math.min(Qt,Et.count)):ee!=null&&(Lt=Math.max(Lt,0),Qt=Math.min(Qt,ee.count));let Ce=Qt-Lt;if(Ce<0||Ce===1/0)return;vt.setup(V,G,_t,Z,Et);let ge,fe=J;if(Et!==null&&(ge=b.get(Et),fe=rt,fe.setIndex(ge)),V.isMesh)G.wireframe===!0?(gt.setLineWidth(G.wireframeLinewidth*Ci()),fe.setMode(B.LINES)):fe.setMode(B.TRIANGLES);else if(V.isLine){let si=G.linewidth;si===void 0&&(si=1),gt.setLineWidth(si*Ci()),V.isLineSegments?fe.setMode(B.LINES):V.isLineLoop?fe.setMode(B.LINE_LOOP):fe.setMode(B.LINE_STRIP)}else V.isPoints?fe.setMode(B.POINTS):V.isSprite&&fe.setMode(B.TRIANGLES);if(V.isBatchedMesh)if(be.get("WEBGL_multi_draw"))fe.renderMultiDraw(V._multiDrawStarts,V._multiDrawCounts,V._multiDrawCount);else{let si=V._multiDrawStarts,It=V._multiDrawCounts,di=V._multiDrawCount,re=Et?b.get(Et).bytesPerElement:1,Zn=kt.get(G).currentProgram.getUniforms();for(let ri=0;ri<di;ri++)Zn.setValue(B,"_gl_DrawID",ri),fe.render(si[ri]/re,It[ri])}else if(V.isInstancedMesh)fe.renderInstances(Lt,Ce,V.count);else if(Z.isInstancedBufferGeometry){let si=Z._maxInstanceCount!==void 0?Z._maxInstanceCount:1/0,It=Math.min(Z.instanceCount,si);fe.renderInstances(Lt,Ce,It)}else fe.render(Lt,Ce)};function xh(E,F,Z,G){O!==null&&E.isNodeMaterial&&O.setObject(G,E),he===!0&&Q.setState(E,Z,!1),E.transparent===!0&&E.side===$e&&E.forceSinglePass===!1?(E.side=ti,E.needsUpdate=!0,sr(E,F,G),E.side=Bn,E.needsUpdate=!0,sr(E,F,G),E.side=$e):sr(E,F,G)}this.compile=function(E,F,Z=null){Z===null&&(Z=E),O!==null&&O.renderStart(E,F,Z),S=j.get(Z),S.init(F),M.push(S),Z.traverseVisible(function(V){V.isLight&&V.layers.test(F.layers)&&(S.pushLight(V),V.castShadow&&S.pushShadow(V))}),E!==Z&&E.traverseVisible(function(V){V.isLight&&V.layers.test(F.layers)&&(S.pushLight(V),V.castShadow&&S.pushShadow(V))}),S.setupLights(),O!==null&&O.updateLights(S.state.lightsArray),Ai=this.localClippingEnabled,he=Q.init(this.clippingPlanes,Ai),he===!0&&Q.setGlobalState(this.clippingPlanes,F),O!==null&&ft.render(S.state.shadowsArray,Z,F);let G=new Set;return E.traverse(function(V){if(!(V.isMesh||V.isPoints||V.isLine||V.isSprite))return;let yt=V.material;if(yt)if(Array.isArray(yt))for(let Pt=0;Pt<yt.length;Pt++){let _t=yt[Pt];xh(_t,Z,F,V),G.add(_t)}else xh(yt,Z,F,V),G.add(yt)}),S=M.pop(),O!==null&&O.renderEnd(),G},this.compileAsync=function(E,F,Z=null){let G=this.compile(E,F,Z);return new Promise(V=>{function yt(){if(G.forEach(function(Pt){let Et=kt.get(Pt).currentProgram;(Et===void 0||Et.isReady())&&G.delete(Pt)}),G.size===0){V(E);return}setTimeout(yt,10)}be.get("KHR_parallel_shader_compile")!==null?yt():setTimeout(yt,10)})};let Cl=null;function Xd(E){Cl&&Cl(E)}function yh(){Yn.stop()}function _h(){Yn.start()}let Yn=new gd;Yn.setAnimationLoop(Xd),typeof self<"u"&&Yn.setContext(self),this.setAnimationLoop=function(E){Cl=E,at.setAnimationLoop(E),E===null?Yn.stop():Yn.start()},at.addEventListener("sessionstart",yh),at.addEventListener("sessionend",_h),this.render=function(E,F){if(F!==void 0&&F.isCamera!==!0){Ot("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(U===!0)return;O!==null&&O.renderStart(E,F);let Z=at.enabled===!0&&at.isPresenting===!0,G=I!==null&&(et===null||Z)&&I.begin(A,et);if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),F.parent===null&&F.matrixWorldAutoUpdate===!0&&F.updateMatrixWorld(),at.enabled===!0&&at.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(at.cameraAutoUpdate===!0&&at.updateCamera(F),F=at.getCamera()),E.isScene===!0&&E.onBeforeRender(A,E,F,et),S=j.get(E,M.length),S.init(F),S.state.textureUnits=Xt.getTextureUnits(),M.push(S),Se.multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse),F.isArrayCamera?He.setFromArrayCamera(F):jt.setFromProjectionMatrix(Se,Li,F.reversedDepth),Ai=this.localClippingEnabled,he=Q.init(this.clippingPlanes,Ai),T=xt.get(E,x.length),T.init(),x.push(T),this.info.render.frame++,at.enabled===!0&&at.isPresenting===!0){let Pt=A.xr.getDepthSensingMesh();Pt!==null&&Pl(Pt,F,-1/0,A.sortObjects)}Pl(E,F,0,A.sortObjects),T.finish(),O!==null&&O.updateLights(S.state.lightsArray),A.sortObjects===!0&&T.sort(W,At),Ri=at.enabled===!1||at.isPresenting===!1||at.hasDepthSensing()===!1,Ri&&Ct.addToRenderList(T,E),this.info.autoReset===!0&&this.info.reset(),he===!0&&Q.beginShadows();let V=S.state.shadowsArray;if(ft.render(V,E,F),he===!0&&Q.endShadows(),(G&&I.hasRenderPass())===!1){let Pt=T.opaque,_t=T.transmissive;if(S.setupLights(),F.isArrayCamera){let Et=F.cameras;if(_t.length>0)for(let Nt=0,Vt=Et.length;Nt<Vt;Nt++){let ee=Et[Nt];Mh(Pt,_t,E,ee)}Ri&&Ct.render(E);for(let Nt=0,Vt=Et.length;Nt<Vt;Nt++){let ee=Et[Nt];vh(T,E,ee,ee.viewport)}}else _t.length>0&&Mh(Pt,_t,E,F),Ri&&Ct.render(E),vh(T,E,F)}et!==null&&X===0&&(Xt.updateMultisampleRenderTarget(et),Xt.updateRenderTargetMipmap(et)),G&&I.end(A),E.isScene===!0&&E.onAfterRender(A,E,F),vt.resetDefaultState(),Y=-1,tt=null,M.pop(),M.length>0?(S=M[M.length-1],Xt.setTextureUnits(S.state.textureUnits),he===!0&&Q.setGlobalState(A.clippingPlanes,S.state.camera)):S=null,x.pop(),x.length>0?T=x[x.length-1]:T=null,O!==null&&O.renderEnd()};function Pl(E,F,Z,G){if(E.visible===!1)return;if(E.layers.test(F.layers)){if(E.isGroup)Z=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(F);else if(E.isLight)S.pushLight(E),E.castShadow&&S.pushShadow(E);else if(E.isSprite){let Pt=F.isArrayCamera?He:jt;if(!E.frustumCulled||E.intersectsFrustum(Pt)){G&&Je.setFromMatrixPosition(E.matrixWorld).applyMatrix4(Se);let _t=st.update(E),Et=E.material;Et.visible&&T.push(E,_t,Et,Z,Je.z,null,F)}}else if(E.isMesh||E.isLine||E.isPoints){let Pt=F.isArrayCamera?He:jt;if(!E.frustumCulled||E.intersectsFrustum(Pt)){let _t=st.update(E),Et=E.material;if(G&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),Je.copy(E.boundingSphere.center)):(_t.boundingSphere===null&&_t.computeBoundingSphere(),Je.copy(_t.boundingSphere.center)),Je.applyMatrix4(E.matrixWorld).applyMatrix4(Se)),Array.isArray(Et)){let Nt=_t.groups;for(let Vt=0,ee=Nt.length;Vt<ee;Vt++){let Lt=Nt[Vt],Qt=Et[Lt.materialIndex];Qt&&Qt.visible&&T.push(E,_t,Qt,Z,Je.z,Lt,F)}}else Et.visible&&T.push(E,_t,Et,Z,Je.z,null,F)}}}let yt=E.children;for(let Pt=0,_t=yt.length;Pt<_t;Pt++)Pl(yt[Pt],F,Z,G)}function vh(E,F,Z,G){let{opaque:V,transmissive:yt,transparent:Pt}=E;S.setupLightsView(Z),he===!0&&Q.setGlobalState(A.clippingPlanes,Z),G&&gt.viewport(lt.copy(G)),V.length>0&&na(V,F,Z),yt.length>0&&na(yt,F,Z),Pt.length>0&&na(Pt,F,Z),gt.buffers.depth.setTest(!0),gt.buffers.depth.setMask(!0),gt.buffers.color.setMask(!0),gt.setPolygonOffset(!1)}function Mh(E,F,Z,G){if((Z.isScene===!0?Z.overrideMaterial:null)!==null)return;if(S.state.transmissionRenderTarget[G.id]===void 0){let Lt=be.has("EXT_color_buffer_half_float")||be.has("EXT_color_buffer_float");S.state.transmissionRenderTarget[G.id]=new wi(1,1,{generateMipmaps:!0,type:Lt?Yi:vi,minFilter:rs,samples:Math.max(4,we.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:ie.workingColorSpace})}let yt=S.state.transmissionRenderTarget[G.id],Pt=G.viewport||lt;yt.setSize(Pt.z*A.transmissionResolutionScale,Pt.w*A.transmissionResolutionScale);let _t=A.getRenderTarget(),Et=A.getActiveCubeFace(),Nt=A.getActiveMipmapLevel();A.setRenderTarget(yt),A.getClearColor(K),ht=A.getClearAlpha(),ht<1&&A.setClearColor(16777215,.5),A.clear(),Ri&&Ct.render(Z);let Vt=A.toneMapping;A.toneMapping=an;let ee=G.viewport;if(G.viewport!==void 0&&(G.viewport=void 0),S.setupLightsView(G),he===!0&&Q.setGlobalState(A.clippingPlanes,G),na(E,Z,G),Xt.updateMultisampleRenderTarget(yt),Xt.updateRenderTargetMipmap(yt),be.has("WEBGL_multisampled_render_to_texture")===!1){let Lt=!1;for(let Qt=0,Ce=F.length;Qt<Ce;Qt++){let ge=F[Qt],{object:fe,geometry:si,material:It,group:di}=ge;if(It.side===$e&&fe.layers.test(G.layers)){let re=It.side;It.side=ti,It.needsUpdate=!0,Sh(fe,Z,G,si,It,di),It.side=re,It.needsUpdate=!0,Lt=!0}}Lt===!0&&(Xt.updateMultisampleRenderTarget(yt),Xt.updateRenderTargetMipmap(yt))}A.setRenderTarget(_t,Et,Nt),A.setClearColor(K,ht),ee!==void 0&&(G.viewport=ee),A.toneMapping=Vt}function na(E,F,Z){let G=F.isScene===!0?F.overrideMaterial:null;for(let V=0,yt=E.length;V<yt;V++){let Pt=E[V],{object:_t,geometry:Et,group:Nt}=Pt,Vt=Pt.material;Vt.allowOverride===!0&&G!==null&&(Vt=G),_t.layers.test(Z.layers)&&Sh(_t,F,Z,Et,Vt,Nt)}}function Sh(E,F,Z,G,V,yt){O!==null&&V.isNodeMaterial&&O.setObject(E,V),E.onBeforeRender(A,F,Z,G,V,yt),E.modelViewMatrix.multiplyMatrices(Z.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),V.onBeforeRender(A,F,Z,G,E,yt),V.transparent===!0&&V.side===$e&&V.forceSinglePass===!1?(V.side=ti,V.needsUpdate=!0,A.renderBufferDirect(Z,F,G,V,E,yt),V.side=Bn,V.needsUpdate=!0,A.renderBufferDirect(Z,F,G,V,E,yt),V.side=$e):A.renderBufferDirect(Z,F,G,V,E,yt),E.onAfterRender(A,F,Z,G,V,yt)}function bh(E){let F=0;for(let Z of E)Z.texture!==null&&F++;return F}function sr(E,F,Z){F.isScene!==!0&&(F=Mi);let G=kt.get(E),V=S.state.lights,yt=S.state.shadowsArray,Pt=V.state.version,_t=it.getParameters(E,V.state,yt,F,Z,S.state.lightProbeGridArray),Et=it.getProgramCacheKey(_t),Nt=G.programs;G.environment=E.isMeshStandardMaterial||E.isMeshLambertMaterial||E.isMeshPhongMaterial?F.environment:null,G.fog=F.fog;let Vt=E.isMeshStandardMaterial||E.isMeshLambertMaterial&&!E.envMap||E.isMeshPhongMaterial&&!E.envMap;G.envMap=P.get(E.envMap||G.environment,Vt),G.envMapRotation=G.environment!==null&&E.envMap===null?F.environmentRotation:E.envMapRotation,Nt===void 0&&(E.addEventListener("dispose",Zt),Nt=new Map,G.programs=Nt,G.programVariants=new Map);let ee=Nt.get(Et);if(ee!==void 0){if(G.currentProgram===ee&&G.lightsStateVersion===Pt)return Eh(E,_t),ee}else _t.uniforms=it.getUniforms(E),O!==null&&E.isNodeMaterial&&O.build(E,Z,_t),E.onBeforeCompile(_t,A),ee=it.acquireProgram(_t,Et),Nt.set(Et,ee),G.uniforms=_t.uniforms;let Lt=G.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(Lt.clippingPlanes=Q.uniform),Eh(E,_t),G.needsLights=$d(E),G.lightsStateVersion=Pt,G.needsLights&&(Lt.ambientLightColor.value=V.state.ambient,Lt.sunLights.value=V.state.sun,Lt.sunLightShadows.value=V.state.sunShadow,Lt.directionalLights.value=V.state.directional,Lt.directionalLightShadows.value=V.state.directionalShadow,Lt.spotLights.value=V.state.spot,Lt.spotLightShadows.value=V.state.spotShadow,Lt.rectAreaLights.value=V.state.rectArea,Lt.ltc_1.value=V.state.rectAreaLTC1,Lt.ltc_2.value=V.state.rectAreaLTC2,Lt.pointLights.value=V.state.point,Lt.pointLightShadows.value=V.state.pointShadow,Lt.hemisphereLights.value=V.state.hemi,Lt.sunShadowMatrix.value=V.state.sunShadowMatrix,Lt.sunShadowCascade.value=V.state.sunShadowCascade,Lt.directionalShadowMatrix.value=V.state.directionalShadowMatrix,Lt.spotLightMatrix.value=V.state.spotLightMatrix,Lt.spotLightMap.value=V.state.spotLightMap,Lt.pointShadowMatrix.value=V.state.pointShadowMatrix),G.numLightProbeGrids=bh(S.state.lightProbeGridArray),G.currentProgram=ee,G.uniformsList=null,ee}function qd(E,F,Z,G,V){let yt=kt.get(E),Pt=yt.currentProgram.id+","+G+","+V,_t=yt.programVariants.get(Pt);return _t===void 0?(_t=sr(E,F,Z),yt.programVariants.set(Pt,_t)):(yt.currentProgram=_t,yt.uniformsList=null,yt.outputColorSpace=G,yt.toneMapping=V),_t}function wh(E){if(E.uniformsList===null){let F=E.currentProgram.getUniforms();E.uniformsList=Zs.seqWithValue(F.seq,E.uniforms)}return E.uniformsList}function Eh(E,F){let Z=kt.get(E);Z.outputColorSpace=F.outputColorSpace,Z.batching=F.batching,Z.batchingColor=F.batchingColor,Z.instancing=F.instancing,Z.instancingColor=F.instancingColor,Z.instancingMorph=F.instancingMorph,Z.skinning=F.skinning,Z.morphTargets=F.morphTargets,Z.morphNormals=F.morphNormals,Z.morphColors=F.morphColors,Z.morphTargetsCount=F.morphTargetsCount,Z.numClippingPlanes=F.numClippingPlanes,Z.numIntersection=F.numClipIntersection,Z.vertexAlphas=F.vertexAlphas,Z.vertexTangents=F.vertexTangents,Z.toneMapping=F.toneMapping}function Yd(E,F,Z,G,V){F.isScene!==!0&&(F=Mi),Xt.resetTextureUnits();let yt=F.fog,Pt=G.isMeshStandardMaterial||G.isMeshLambertMaterial||G.isMeshPhongMaterial?F.environment:null,_t=et===null?A.outputColorSpace:et.isXRRenderTarget===!0?et.texture.colorSpace:ie.workingColorSpace,Et=G.isMeshStandardMaterial||G.isMeshLambertMaterial&&!G.envMap||G.isMeshPhongMaterial&&!G.envMap,Nt=P.get(G.envMap||Pt,Et),Vt=G.vertexColors===!0&&!!Z.attributes.color&&Z.attributes.color.itemSize===4,ee=!!Z.attributes.tangent&&(!!G.normalMap||G.anisotropy>0),Lt=!!Z.morphAttributes.position,Qt=!!Z.morphAttributes.normal,Ce=!!Z.morphAttributes.color,ge=an;G.toneMapped&&(et===null||et.isXRRenderTarget===!0)&&(ge=A.toneMapping);let fe=Z.morphAttributes.position||Z.morphAttributes.normal||Z.morphAttributes.color,si=fe!==void 0?fe.length:0,It=kt.get(G),di=S.state.lights;if(he===!0&&(Ai===!0||E!==tt)){let ye=E===tt&&G.id===Y;Q.setState(G,E,ye)}let re=!1,Zn=!1;G.version===It.__version?It.needsLights&&It.lightsStateVersion!==di.state.version||V.isBatchedMesh&&It.batching===!1||!V.isBatchedMesh&&It.batching===!0||V.isBatchedMesh&&It.batchingColor===!0&&V._colorsTexture===null||V.isBatchedMesh&&It.batchingColor===!1&&V._colorsTexture!==null||V.isInstancedMesh&&It.instancing===!1||!V.isInstancedMesh&&It.instancing===!0||V.isSkinnedMesh&&It.skinning===!1||!V.isSkinnedMesh&&It.skinning===!0||V.isInstancedMesh&&It.instancingColor===!0&&V.instanceColor===null||V.isInstancedMesh&&It.instancingColor===!1&&V.instanceColor!==null||V.isInstancedMesh&&It.instancingMorph===!0&&V.morphTexture===null||V.isInstancedMesh&&It.instancingMorph===!1&&V.morphTexture!==null||It.envMap!==Nt||G.fog===!0&&It.fog!==yt||It.numClippingPlanes!==void 0&&(It.numClippingPlanes!==Q.numPlanes||It.numIntersection!==Q.numIntersection)||It.vertexAlphas!==Vt||It.vertexTangents!==ee||It.morphTargets!==Lt||It.morphNormals!==Qt||It.morphColors!==Ce||It.morphTargetsCount!==si||It.numLightProbeGrids!==bh(S.state.lightProbeGridArray)?re=!0:(It.outputColorSpace!==_t||It.toneMapping!==ge)&&(Zn=!0):(re=!0,It.__version=G.version);let ri=It.currentProgram;(re===!0||Zn===!0)&&(ri=Zn===!0?qd(G,F,V,_t,ge):sr(G,F,V),O&&G.isNodeMaterial&&O.onUpdateProgram(G,ri,It));let sa=!1,Tn=!1,$n=!1,se=ri.getUniforms(),Ye=It.uniforms;if(gt.useProgram(ri.program)&&(sa=!0,Tn=!0,$n=!0),G.id!==Y&&(Y=G.id,Tn=!0),sa||tt!==E){gt.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),se.setValue(B,"projectionMatrix",E.projectionMatrix),se.setValue(B,"viewMatrix",E.matrixWorldInverse);let Ve=se.map.cameraPosition;Ve!==void 0&&Ve.setValue(B,Oi.setFromMatrixPosition(E.matrixWorld)),we.logarithmicDepthBuffer&&se.setValue(B,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(G.isMeshPhongMaterial||G.isMeshToonMaterial||G.isMeshLambertMaterial||G.isMeshBasicMaterial||G.isMeshStandardMaterial||G.isShaderMaterial)&&se.setValue(B,"isOrthographic",E.isOrthographicCamera===!0),tt!==E&&(tt=E,Tn=!0,$n=!0)}if(It.needsLights&&(di.state.sunShadowMap.length>0&&se.setValue(B,"sunShadowMap",di.state.sunShadowMap,Xt),di.state.directionalShadowMap.length>0&&se.setValue(B,"directionalShadowMap",di.state.directionalShadowMap,Xt),di.state.spotShadowMap.length>0&&se.setValue(B,"spotShadowMap",di.state.spotShadowMap,Xt),di.state.pointShadowMap.length>0&&se.setValue(B,"pointShadowMap",di.state.pointShadowMap,Xt)),V.isSkinnedMesh){se.setOptional(B,V,"bindMatrix"),se.setOptional(B,V,"bindMatrixInverse");let ye=V.skeleton;ye&&(ye.boneTexture===null&&ye.computeBoneTexture(),se.setValue(B,"boneTexture",ye.boneTexture,Xt))}V.isBatchedMesh&&(se.setOptional(B,V,"batchingTexture"),se.setValue(B,"batchingTexture",V._matricesTexture,Xt),se.setOptional(B,V,"batchingIdTexture"),se.setValue(B,"batchingIdTexture",V._indirectTexture,Xt),se.setOptional(B,V,"batchingColorTexture"),V._colorsTexture!==null&&se.setValue(B,"batchingColorTexture",V._colorsTexture,Xt));let zi=Z.morphAttributes;if((zi.position!==void 0||zi.normal!==void 0||zi.color!==void 0)&&D.update(V,Z,ri),(Tn||It.receiveShadow!==V.receiveShadow)&&(It.receiveShadow=V.receiveShadow,se.setValue(B,"receiveShadow",V.receiveShadow)),(G.isMeshStandardMaterial||G.isMeshLambertMaterial||G.isMeshPhongMaterial)&&G.envMap===null&&F.environment!==null&&(Ye.envMapIntensity.value=F.environmentIntensity),Ye.dfgLUT!==void 0&&(Ye.dfgLUT.value=Fx()),Tn){if(se.setValue(B,"toneMappingExposure",A.toneMappingExposure),It.needsLights&&Zd(Ye,$n),yt&&G.fog===!0&&dt.refreshFogUniforms(Ye,yt),dt.refreshMaterialUniforms(Ye,G,C,R,S.state.transmissionRenderTarget[E.id]),It.needsLights&&It.numLightProbeGrids>0){let ye=v,Ve=0;for(let ji of S.state.lightProbeGridArray)ji.texture!==null&&(ye.textures[Ve]=ji.texture,ye.min[Ve]=ji.boundingBox.min,ye.max[Ve]=ji.boundingBox.max,ye.resolution[Ve]=ji.resolution,ye.intensity[Ve]=ji.intensity,Ve++);for(let ji in ye)ye[ji].length=Ve;Ye.probesSH.value=ye.textures,Ye.probesMin.value=ye.min,Ye.probesMax.value=ye.max,Ye.probesResolution.value=ye.resolution,Ye.probesIntensity.value=ye.intensity}Zs.upload(B,wh(It),Ye,Xt)}if(G.isShaderMaterial&&G.uniformsNeedUpdate===!0&&(Zs.upload(B,wh(It),Ye,Xt),G.uniformsNeedUpdate=!1),G.isSpriteMaterial&&se.setValue(B,"center",V.center),se.setValue(B,"modelViewMatrix",V.modelViewMatrix),se.setValue(B,"normalMatrix",V.normalMatrix),se.setValue(B,"modelMatrix",V.matrixWorld),G.uniformsGroups!==void 0){let ye=G.uniformsGroups;for(let Ve=0,ji=ye.length;Ve<ji;Ve++){let Ah=ye[Ve];Mt.update(Ah,ri),Mt.bind(Ah,ri)}}return ri}function Zd(E,F){E.ambientLightColor.needsUpdate=F,E.sunLights.needsUpdate=F,E.sunLightShadows.needsUpdate=F,E.directionalLights.needsUpdate=F,E.directionalLightShadows.needsUpdate=F,E.pointLights.needsUpdate=F,E.pointLightShadows.needsUpdate=F,E.spotLights.needsUpdate=F,E.spotLightShadows.needsUpdate=F,E.rectAreaLights.needsUpdate=F,E.hemisphereLights.needsUpdate=F}function $d(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return $},this.getActiveMipmapLevel=function(){return X},this.getRenderTarget=function(){return et},this.setRenderTargetTextures=function(E,F,Z){let G=kt.get(E);G.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,G.__autoAllocateDepthBuffer===!1&&(G.__useRenderToTexture=!1),kt.get(E.texture).__webglTexture=F,kt.get(E.depthTexture).__webglTexture=G.__autoAllocateDepthBuffer?void 0:Z,G.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,F){let Z=kt.get(E);Z.__webglFramebuffer=F,Z.__useDefaultFramebuffer=F===void 0},this.setRenderTarget=function(E,F=0,Z=0){et=E,$=F,X=Z;let G=null,V=!1,yt=!1;if(E){let _t=kt.get(E);if(_t.__useDefaultFramebuffer!==void 0){gt.bindFramebuffer(B.FRAMEBUFFER,_t.__webglFramebuffer),lt.copy(E.viewport),pt.copy(E.scissor),Gt=E.scissorTest,gt.viewport(lt),gt.scissor(pt),gt.setScissorTest(Gt),Y=-1;return}else if(_t.__webglFramebuffer===void 0)Xt.setupRenderTarget(E);else if(_t.__hasExternalTextures)Xt.rebindTextures(E,kt.get(E.texture).__webglTexture,kt.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){let Vt=E.depthTexture;if(_t.__boundDepthTexture!==Vt){if(Vt!==null&&kt.has(Vt)&&(E.width!==Vt.image.width||E.height!==Vt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Xt.setupDepthRenderbuffer(E)}}let Et=E.texture;(Et.isData3DTexture||Et.isDataArrayTexture||Et.isCompressedArrayTexture)&&(yt=!0);let Nt=kt.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(Nt[F])?G=Nt[F][Z]:G=Nt[F],V=!0):E.samples>0&&Xt.useMultisampledRTT(E)===!1?G=kt.get(E).__webglMultisampledFramebuffer:Array.isArray(Nt)?G=Nt[Z]:G=Nt,lt.copy(E.viewport),pt.copy(E.scissor),Gt=E.scissorTest}else lt.copy(ct).multiplyScalar(C).round(),pt.copy(Tt).multiplyScalar(C).round(),Gt=Rt;if(Z!==0&&(G=N),gt.bindFramebuffer(B.FRAMEBUFFER,G)&&gt.drawBuffers(E,G),gt.viewport(lt),gt.scissor(pt),gt.setScissorTest(Gt),V){let _t=kt.get(E.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_CUBE_MAP_POSITIVE_X+F,_t.__webglTexture,Z)}else if(yt){let _t=F;for(let Et=0;Et<E.textures.length;Et++){let Nt=kt.get(E.textures[Et]);B.framebufferTextureLayer(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0+Et,Nt.__webglTexture,Z,_t)}}else if(E!==null&&Z!==0){let _t=kt.get(E.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,_t.__webglTexture,Z)}Y=-1};function Th(E){let F=kt.get(E);return(F.__readFormat!==E.format||F.__readType!==E.type)&&(F.__readFormat=E.format,F.__readType=E.type,F.__formatReadable=we.textureFormatReadable(E.format),F.__typeReadable=we.textureTypeReadable(E.type)),F}this.readRenderTargetPixels=function(E,F,Z,G,V,yt,Pt,_t=0){if(!(E&&E.isWebGLRenderTarget)){Ot("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Et=kt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Pt!==void 0&&(Et=Et[Pt]),Array.isArray(Et)&&(Et=Et[0]),Et){let Nt=gt.getBoundFramebuffer(B.READ_FRAMEBUFFER);gt.bindFramebuffer(B.READ_FRAMEBUFFER,Et);try{let Vt=E.textures[_t],ee=Vt.format,Lt=Vt.type;E.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+_t);let Qt=Th(Vt);if(Qt.__formatReadable===!1){Ot("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(Qt.__typeReadable===!1){Ot("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}F>=0&&F<=E.width-G&&Z>=0&&Z<=E.height-V&&B.readPixels(F,Z,G,V,ut.convert(ee),ut.convert(Lt),yt)}finally{gt.bindFramebuffer(B.READ_FRAMEBUFFER,Nt)}}},this.readRenderTargetPixelsAsync=async function(E,F,Z,G,V,yt,Pt,_t=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Et=kt.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Pt!==void 0&&(Et=Et[Pt]),Array.isArray(Et)&&(Et=Et[0]),Et)if(F>=0&&F<=E.width-G&&Z>=0&&Z<=E.height-V){let Nt=gt.getBoundFramebuffer(B.READ_FRAMEBUFFER);gt.bindFramebuffer(B.READ_FRAMEBUFFER,Et);let Vt=E.textures[_t],ee=Vt.format,Lt=Vt.type;E.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+_t);let Qt=Th(Vt);if(Qt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(Qt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ce=B.createBuffer();B.bindBuffer(B.PIXEL_PACK_BUFFER,Ce),B.bufferData(B.PIXEL_PACK_BUFFER,yt.byteLength,B.STREAM_READ),B.readPixels(F,Z,G,V,ut.convert(ee),ut.convert(Lt),0),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),gt.bindFramebuffer(B.READ_FRAMEBUFFER,Nt);let ge=B.fenceSync(B.SYNC_GPU_COMMANDS_COMPLETE,0);return B.flush(),await Gu(B,ge,4),B.bindBuffer(B.PIXEL_PACK_BUFFER,Ce),B.getBufferSubData(B.PIXEL_PACK_BUFFER,0,yt),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),B.deleteBuffer(Ce),B.deleteSync(ge),yt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,F=null,Z=0){let G=Math.pow(2,-Z),V=Math.floor(E.image.width*G),yt=Math.floor(E.image.height*G),Pt=F!==null?F.x:0,_t=F!==null?F.y:0;Xt.setTexture2D(E,0),gt.activeTexture(B.TEXTURE0),B.copyTexSubImage2D(B.TEXTURE_2D,Z,0,0,Pt,_t,V,yt),gt.unbindTexture()},this.copyTextureToTexture=function(E,F,Z=null,G=null,V=0,yt=0){let Pt,_t,Et,Nt,Vt,ee,Lt,Qt,Ce,ge=E.isCompressedTexture?E.mipmaps[yt]:E.image;if(Z!==null)Pt=Z.max.x-Z.min.x,_t=Z.max.y-Z.min.y,Et=Z.isBox3?Z.max.z-Z.min.z:1,Nt=Z.min.x,Vt=Z.min.y,ee=Z.isBox3?Z.min.z:0;else{let se=Math.pow(2,-V);Pt=Math.floor(E.width*se),_t=Math.floor(E.height*se),E.isDataArrayTexture?Et=ge.depth:E.isData3DTexture?Et=Math.floor(ge.depth*se):Et=1,Nt=0,Vt=0,ee=0}G!==null?(Lt=G.x,Qt=G.y,Ce=G.z):(Lt=0,Qt=0,Ce=0);let fe=ut.convert(F.format),si=ut.convert(F.type),It;F.isData3DTexture?(Xt.setTexture3D(F,0),It=B.TEXTURE_3D):F.isDataArrayTexture||F.isCompressedArrayTexture?(Xt.setTexture2DArray(F,0),It=B.TEXTURE_2D_ARRAY):(Xt.setTexture2D(F,0),It=B.TEXTURE_2D),gt.activeTexture(B.TEXTURE0),gt.pixelStorei(B.UNPACK_FLIP_Y_WEBGL,F.flipY),gt.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL,F.premultiplyAlpha),gt.pixelStorei(B.UNPACK_ALIGNMENT,F.unpackAlignment);let di=gt.getParameter(B.UNPACK_ROW_LENGTH),re=gt.getParameter(B.UNPACK_IMAGE_HEIGHT),Zn=gt.getParameter(B.UNPACK_SKIP_PIXELS),ri=gt.getParameter(B.UNPACK_SKIP_ROWS),sa=gt.getParameter(B.UNPACK_SKIP_IMAGES);gt.pixelStorei(B.UNPACK_ROW_LENGTH,ge.width),gt.pixelStorei(B.UNPACK_IMAGE_HEIGHT,ge.height),gt.pixelStorei(B.UNPACK_SKIP_PIXELS,Nt),gt.pixelStorei(B.UNPACK_SKIP_ROWS,Vt),gt.pixelStorei(B.UNPACK_SKIP_IMAGES,ee);let Tn=E.isDataArrayTexture||E.isData3DTexture,$n=F.isDataArrayTexture||F.isData3DTexture;if(E.isDepthTexture){let se=kt.get(E),Ye=kt.get(F),zi=kt.get(se.__renderTarget),ye=kt.get(Ye.__renderTarget);gt.bindFramebuffer(B.READ_FRAMEBUFFER,zi.__webglFramebuffer),gt.bindFramebuffer(B.DRAW_FRAMEBUFFER,ye.__webglFramebuffer);for(let Ve=0;Ve<Et;Ve++)Tn&&(B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,kt.get(E).__webglTexture,V,ee+Ve),B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,kt.get(F).__webglTexture,yt,Ce+Ve)),B.blitFramebuffer(Nt,Vt,Nt+Pt,Vt+_t,Lt,Qt,Lt+Pt,Qt+_t,B.DEPTH_BUFFER_BIT,B.NEAREST);gt.bindFramebuffer(B.READ_FRAMEBUFFER,null),gt.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else if(V!==0||E.isRenderTargetTexture||kt.has(E)){let se=kt.get(E),Ye=kt.get(F);gt.bindFramebuffer(B.READ_FRAMEBUFFER,k),gt.bindFramebuffer(B.DRAW_FRAMEBUFFER,q);for(let zi=0;zi<Et;zi++)Tn?B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,se.__webglTexture,V,ee+zi):B.framebufferTexture2D(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,se.__webglTexture,V),$n?B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,Ye.__webglTexture,yt,Ce+zi):B.framebufferTexture2D(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,Ye.__webglTexture,yt),V!==0?B.blitFramebuffer(Nt,Vt,Nt+Pt,Vt+_t,Lt,Qt,Lt+Pt,Qt+_t,B.COLOR_BUFFER_BIT,B.NEAREST):$n?B.copyTexSubImage3D(It,yt,Lt,Qt,Ce+zi,Nt,Vt,Pt,_t):B.copyTexSubImage2D(It,yt,Lt,Qt,Nt,Vt,Pt,_t);gt.bindFramebuffer(B.READ_FRAMEBUFFER,null),gt.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else $n?E.isDataTexture||E.isData3DTexture?B.texSubImage3D(It,yt,Lt,Qt,Ce,Pt,_t,Et,fe,si,ge.data):F.isCompressedArrayTexture?B.compressedTexSubImage3D(It,yt,Lt,Qt,Ce,ge.width,ge.height,Et,fe,ge.data):B.texSubImage3D(It,yt,Lt,Qt,Ce,Pt,_t,Et,fe,si,ge):E.isDataTexture?B.texSubImage2D(B.TEXTURE_2D,yt,Lt,Qt,Pt,_t,fe,si,ge.data):E.isCompressedTexture?B.compressedTexSubImage2D(B.TEXTURE_2D,yt,Lt,Qt,ge.width,ge.height,fe,ge.data):B.texSubImage2D(B.TEXTURE_2D,yt,Lt,Qt,Pt,_t,fe,si,ge);gt.pixelStorei(B.UNPACK_ROW_LENGTH,di),gt.pixelStorei(B.UNPACK_IMAGE_HEIGHT,re),gt.pixelStorei(B.UNPACK_SKIP_PIXELS,Zn),gt.pixelStorei(B.UNPACK_SKIP_ROWS,ri),gt.pixelStorei(B.UNPACK_SKIP_IMAGES,sa),yt===0&&F.generateMipmaps===!0&&F.mipmapsAutoUpdate===!0&&B.generateMipmap(It),gt.unbindTexture()},this.initRenderTarget=function(E){kt.get(E).__webglFramebuffer===void 0&&Xt.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?Xt.setTextureCube(E,0):E.isData3DTexture?Xt.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?Xt.setTexture2DArray(E,0):Xt.setTexture2D(E,0),gt.unbindTexture()},this.resetState=function(){$=0,X=0,et=null,gt.reset(),vt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Li}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=ie._getDrawingBufferColorSpace(t),e.unpackColorSpace=ie._getUnpackColorSpace()}};var ne={minX:-67.5,maxX:67.5,minZ:-67.5,maxZ:67.5,wall:69},sh=58,le=sh*2.4,ei=5,Ad=["HARBOR ROW","IRONWORKS","OLD TOWN","CIVIC MILE","THE CORE"],$i={localX:0,localZ:-57.6,radius:4.2,chunk:ei-1},jr={minX:-67.5,maxX:67.5,minZ:-(ei-1)*le-67.5,maxZ:67.5,wallMinZ:-(ei-1)*le-69,wallMaxZ:69},wt={zMin:3.6,zMax:10.8,floor:-1.2,water:-.56},gi=7.2,Ti=2.4,Sn=[{id:"farwest",name:"RIVERGATE BRIDGE",cols:[-20,-19,-18],centerX:-45.6,deck:"concrete",pier:"metal",road:!0},{id:"west",name:"WEST BRIDGE",cols:[-10,-9,-8],centerX:-21.6,deck:"steel",pier:"metal",road:!1},{id:"main",name:"CENTRAL BRIDGE",cols:[-1,0,1],centerX:0,deck:"concrete",pier:"steel",road:!0},{id:"east",name:"EAST BRIDGE",cols:[8,9,10],centerX:21.6,deck:"concrete",pier:"brick",road:!0},{id:"fareast",name:"IRONWORKS BRIDGE",cols:[18,19,20],centerX:45.6,deck:"steel",pier:"brick",road:!1}],ve={height:1.74,eye:1.62,radius:.34,walkSpeed:6,sprintSpeed:8.8,aimSpeed:4.2,groundAccel:64,airAccel:16,gravity:23,jumpSpeed:8,maxHealth:100,regenDelay:4.2,regenRate:9,spawn:{x:0,z:63.2,yaw:0,pitch:.045}},Ae={magSize:6,reloadTime:1.55,fireCooldown:.52,rocketSpeed:44,rocketLife:5,rocketRadius:.085,blastRadius:7,blastDamage:215,directBonus:88,selfDamage:48,maxSelfKnockback:10.5,fovHip:78,fovAim:52,fovSprint:82,mouseSensitivity:.0021},Js={rocket:{id:"rocket",slot:1,name:"R-6 LAUNCHER",short:"R-6",kind:"rocket",display:"pips",magSize:Ae.magSize,reloadTime:Ae.reloadTime,cooldown:Ae.fireCooldown,projectileSpeed:Ae.rocketSpeed,projectileLife:Ae.rocketLife,rocketRadius:Ae.rocketRadius,blastRadius:Ae.blastRadius,blastDamage:Ae.blastDamage,directBonus:Ae.directBonus,selfDamage:Ae.selfDamage,fovAim:52,kickPitch:.016,kickShake:.26},nailer:{id:"nailer",slot:2,name:"NAILER SMG",short:"NAILER",kind:"hitscan",display:"ticks",magSize:36,reloadTime:1.15,cooldown:.095,damageEnemy:34,damageCar:16,damageBarrel:24,damageBlock:9,spread:.012,range:125,fovAim:64,kickPitch:.0045,kickShake:.06},grenade:{id:"grenade",slot:3,name:"GL-4 CLUSTER",short:"GL-4",kind:"grenade",display:"shells",magSize:4,reloadTime:1.75,cooldown:.7,projectileSpeed:34,projectileGravity:12.5,fuse:1.5,bounce:.34,radius:.16,blastRadius:9.6,blastDamage:400,directBonus:160,selfDamage:52,cluster:{count:2,radius:5.8,damage:240,offset:3.7,delay:.085},fovAim:58,kickPitch:.013,kickShake:.36},seeker:{id:"seeker",slot:4,name:"WASP SEEKER",short:"WASP",kind:"seeker",display:"pips",magSize:4,reloadTime:2,cooldown:.58,projectileSpeed:34,projectileLife:7.5,rocketRadius:.095,homing:{acquireRange:125,reacquire:.28,turnRate:2.8,speedMax:54,coneDeg:110},blastRadius:6.6,blastDamage:210,directBonus:70,selfDamage:36,fovAim:56,kickPitch:.013,kickShake:.2},laser:{id:"laser",slot:5,name:"ARC-7 LASER",short:"ARC-7",kind:"laser",display:"ticks",magSize:28,reloadTime:1.7,cooldown:.055,damageEnemy:12,damageCar:9,damageBarrel:12,damageBlock:6.5,spread:.0025,range:115,fovAim:62,kickPitch:9e-4,kickShake:.014,reloadLabel:"COOLING"}},ii=["rocket","nailer","grenade","seeker","laser"],Me={radius:.46,height:1.25,hp:30,blastRadius:7.6,blastDamage:225,selfDamage:42,score:50,fuseMin:.1,fuseMax:.28},Ki={hp:95,blastRadius:7.8,blastDamage:230,selfDamage:44,score:85,fuseMin:.07,fuseMax:.14,pushRadius:1.45},ze={maxAlive:8,initial:2,initialDelay:4.5,spawnMin:5,spawnMax:9.5,spawnRampTime:210,telegraphTime:1.15,types:{scout:{id:"scout",name:"SCOUT DRONE",ground:!1,hp:44,score:65,speed:5,accel:9,prefDist:16,hover:6.5,radius:.78,scale:1,fireMin:2.3,fireMax:3.7,shotSpeed:22,shotRadius:2.9,shotBlockDamage:64,shotPlayerDamage:6,directPlayerDamage:5,deathRadius:2.3,deathBlockDamage:50,deathPlayerDamage:4,color:16751158,projectileColor:16742942},bomber:{id:"bomber",name:"BOMBER DRONE",ground:!1,hp:88,score:105,speed:3.7,accel:6.5,prefDist:21,hover:8.5,radius:1,scale:1.38,fireMin:3.4,fireMax:5,shotSpeed:16,shotRadius:4.3,shotBlockDamage:112,shotPlayerDamage:12,directPlayerDamage:10,deathRadius:3.2,deathBlockDamage:78,deathPlayerDamage:8,color:16734762,projectileColor:16730666},trooper:{id:"trooper",name:"SAPPER WALKER",ground:!0,hp:72,score:130,speed:3.4,accel:8,prefDist:12,hover:0,centerH:.98,radius:.62,scale:1,fireMin:2.1,fireMax:3.3,shotSpeed:27,shotRadius:2,shotBlockDamage:46,shotPlayerDamage:5,directPlayerDamage:4,deathRadius:2.4,deathBlockDamage:55,deathPlayerDamage:5,color:16765514,projectileColor:16765514},brute:{id:"brute",name:"SIEGE WALKER",ground:!0,hp:230,score:280,speed:2,accel:4.5,prefDist:17,hover:0,centerH:1.42,radius:.95,scale:1,fireMin:3.1,fireMax:4.6,shotSpeed:20,shotRadius:4.8,shotBlockDamage:150,shotPlayerDamage:13,directPlayerDamage:11,deathRadius:4,deathBlockDamage:120,deathPlayerDamage:11,color:16738862,projectileColor:16738858}}},Qr=4,ls=5,ta={concrete:{label:"CONCRETE",hp:135,score:24,capacity:28,tint:11844028,chunkColors:["#b0b5b8","#949a9e","#c9ccce","#7c8286"]},brick:{label:"BRICK",hp:88,score:18,capacity:19,tint:12084040,chunkColors:["#a85239","#c06a4e","#8f4332","#d08465"]},wood:{label:"CRATE",hp:58,score:12,capacity:11,tint:12158285,chunkColors:["#b17b45","#956237","#cc9a60","#7a4f2c"]},metal:{label:"CONTAINER",hp:195,score:34,capacity:30,tint:15759930,chunkColors:["#d9612f","#b84a23","#ee8246","#8e381c"]},steel:{label:"STEEL",hp:165,score:28,capacity:27,tint:6268630,chunkColors:["#4c7f9e","#3a637c","#69a0bd","#2b4b60"]},glass:{label:"GLASS",hp:68,score:24,capacity:16,tint:6991568,chunkColors:["#6bb6db","#3f87ae","#b6e0f0","#2a5c7a"]}},Le={tower:"MERIDIAN TOWER",bank:"ATLAS BANK",hotel:"GRAPHITE HOTEL",citadel:"THE CITADEL",northstar:"NORTHSTAR TOWER",exchange:"HARBOR EXCHANGE",lofts:"FOUNDRY LOFTS",dockhouse:"DOCK HOUSE",harborHouse:"HARBOR HOUSE",eastgate:"EASTGATE TOWER",brickyard:"BRICKYARD LOFTS",garage:"PARKING GARAGE",westDepot:"WEST DEPOT",westMarket:"WEST MARKET",eastGarage:"EAST GARAGE",steelworks:"STEELWORKS",office:"SITE OFFICE",crates:"CRATE STACKS",barricade:"BARRICADES",kiosk:"PLAZA KIOSK",fuel:"FUEL DRUM",car:"VEHICLE"},rh="breakpoint.best.v4";function ke(s){let t=s>>>0;return function(){t|=0,t=t+1831565813|0;let i=Math.imul(t^t>>>15,1|t);return i=i+Math.imul(i^i>>>7,61|i)^i,((i^i>>>14)>>>0)/4294967296}}function bn(s){let t=document.createElement("canvas");return t.width=s,t.height=s,t}function hn(s,{repeat:t=!1,srgb:e=!0}={}){let i=new Cr(s);return e&&(i.colorSpace=je),t&&(i.wrapS=In,i.wrapT=In),i.anisotropy=4,i}function fl(s,t,e,i,n,r){let a=Math.min(r,i*.5,n*.5);s.beginPath(),s.moveTo(t+a,e),s.lineTo(t+i-a,e),s.quadraticCurveTo(t+i,e,t+i,e+a),s.lineTo(t+i,e+n-a),s.quadraticCurveTo(t+i,e+n,t+i-a,e+n),s.lineTo(t+a,e+n),s.quadraticCurveTo(t,e+n,t,e+n-a),s.lineTo(t,e+a),s.quadraticCurveTo(t,e,t+a,e),s.closePath()}function ah(s,t,e,i,n,r,a,o){let[l,c,h,u]=i;for(let d=0;d<e;d++){let f=l+t()*(h-l),p=c+t()*(u-c),y=r+t()*(a-r);s.globalAlpha=o*(.35+t()*.65),s.fillStyle=n[t()*n.length|0],s.beginPath(),s.arc(f,p,y,0,Math.PI*2),s.fill(),t()>.72&&s.fillRect(f-y,p-y*.4,y*2,y*.8)}s.globalAlpha=1}function Ox(s,t,e=256){let i=e/256;s.save(),s.lineCap="round",s.lineJoin="round",s.fillStyle="rgba(255,255,255,0.08)";for(let r=0;r<13;r++){let a=e*(.18+t()*.64),o=e*(.18+t()*.64);s.beginPath(),s.ellipse(a,o,(5+t()*16)*i,(3+t()*9)*i,t()*Math.PI,0,Math.PI*2),s.fill()}let n=4+(t()*2|0);for(let r=0;r<n;r++){let a=t()*4|0,o=a===0?12*i:a===1?e-12*i:e*(.2+t()*.6),l=a===2?12*i:a===3?e-12*i:e*(.2+t()*.6);(a===0||a===1)&&(l=e*(.15+t()*.7));let h=Math.atan2(e*.5-l,e*.5-o)+(t()-.5)*.9,u=[[o,l]],d=6+(t()*4|0);for(let f=0;f<d;f++){h+=(t()-.5)*1.05;let p=e*(.045+t()*.075);if(o=Ke.clamp(o+Math.cos(h)*p,12*i,e-12*i),l=Ke.clamp(l+Math.sin(h)*p,12*i,e-12*i),u.push([o,l]),t()>.62){let y=h+(t()>.5?1:-1)*(.6+t()*.6),m=e*(.04+t()*.06),g=Ke.clamp(o+Math.cos(y)*m,12*i,e-12*i),_=Ke.clamp(l+Math.sin(y)*m,12*i,e-12*i);s.strokeStyle="rgba(12,10,10,0.62)",s.lineWidth=2.4*i,s.beginPath(),s.moveTo(o,l),s.lineTo(g,_),s.stroke()}}s.strokeStyle="rgba(255,255,255,0.16)",s.lineWidth=2.2*i,s.beginPath(),u.forEach(([f,p],y)=>y===0?s.moveTo(f+2*i,p+2*i):s.lineTo(f+2*i,p+2*i)),s.stroke(),s.strokeStyle="rgba(8,7,7,0.82)",s.lineWidth=(3.5+t()*2.5)*i,s.beginPath(),u.forEach(([f,p],y)=>y===0?s.moveTo(f,p):s.lineTo(f,p)),s.stroke()}s.restore()}function Rd(s,t,e=1){let i=t/256;s.save(),s.strokeStyle=`rgba(255,255,255,${.07*e})`,s.lineWidth=2.5*i,s.beginPath(),s.moveTo(3*i,t-3*i),s.lineTo(3*i,3*i),s.lineTo(t-3*i,3*i),s.stroke(),s.strokeStyle=`rgba(0,0,0,${.14*e})`,s.beginPath(),s.moveTo(t-3*i,3*i),s.lineTo(t-3*i,t-3*i),s.lineTo(3*i,t-3*i),s.stroke(),s.restore()}function Bx(s,t,e){let i=e/256,n=s.createLinearGradient(0,0,e,e);n.addColorStop(0,"#c2c6c8"),n.addColorStop(.5,"#b3b8bb"),n.addColorStop(1,"#9fa5a9"),s.fillStyle=n,s.fillRect(0,0,e,e);let r=["#d0d3d4","#979da1","#b9bec1","#c6cacc","#8e9498"];for(let o=0;o<26;o++){let l=t()*e,c=t()*e,h=e*(.08+t()*.24),u=s.createRadialGradient(l,c,0,l,c,h);u.addColorStop(0,r[t()*r.length|0]),u.addColorStop(1,"rgba(0,0,0,0)"),s.globalAlpha=.16+t()*.12,s.fillStyle=u,s.fillRect(l-h,c-h,h*2,h*2)}s.globalAlpha=1,ah(s,t,1e3,[8*i,8*i,e-8*i,e-8*i],["#e0e3e4","#7d8488","#c4c8ca","#6d7478"],.6*i,2.2*i,.34),s.fillStyle="rgba(30,34,38,0.32)",s.fillRect(10*i,88*i,e-20*i,2.2*i),s.fillRect(10*i,174*i,e-20*i,2.2*i),s.fillStyle="rgba(255,255,255,0.13)",s.fillRect(10*i,90.5*i,e-20*i,1.2*i),s.fillRect(10*i,176.5*i,e-20*i,1.2*i);let a=[[46,48],[210,48],[128,131],[46,220],[210,220],[128,217]];for(let[o,l]of a)s.fillStyle="rgba(20,22,25,0.55)",s.beginPath(),s.arc(o*i,l*i,5.5*i,0,Math.PI*2),s.fill(),s.fillStyle="rgba(255,255,255,0.14)",s.beginPath(),s.arc(o*i-1.5*i,l*i-1.5*i,2*i,0,Math.PI*2),s.fill();s.fillStyle="rgba(30,34,38,0.16)",s.fillRect(e*.5-1.2*i,8*i,2.4*i,e-16*i),s.fillStyle="rgba(255,255,255,0.1)",s.fillRect(e*.5+1.2*i,8*i,1.2*i,e-16*i)}function zx(s,t,e){let i=e/256;s.fillStyle="#4a3a33",s.fillRect(0,0,e,e),ah(s,t,500,[0,0,e,e],["#6a564c","#332823","#7a6559"],.6*i,2*i,.4),s.save(),s.beginPath(),s.rect(10*i,10*i,e-20*i,e-20*i),s.clip();let n=["#b25c43","#c2684c","#a5513a","#cc7659","#984935","#be6448","#ab553d"],r=41*i,a=5*i,o=0;for(let l=8*i;l<e-6*i;l+=r){let c=62*i,h=o%2===0?-c*.5:0;for(let u=h-c;u<e+c;u+=c){let d=u+a*.5,f=l+a*.5,p=c-a,y=r-a,m=n[t()*n.length|0];s.fillStyle=m,fl(s,d,f,p,y,3.5*i),s.fill();let g=s.createLinearGradient(d,f,d,f+y);g.addColorStop(0,"rgba(255,225,200,0.16)"),g.addColorStop(.45,"rgba(0,0,0,0)"),g.addColorStop(1,"rgba(20,8,5,0.28)"),s.fillStyle=g,fl(s,d,f,p,y,3.5*i),s.fill();let _=5+(t()*5|0);for(let w=0;w<_;w++){s.fillStyle=t()>.5?"rgba(40,16,10,0.32)":"rgba(255,220,190,0.16)";let v=d+3*i+t()*(p-6*i),T=f+3*i+t()*(y-6*i);s.fillRect(v,T,(1+t()*4)*i,(1+t()*2.5)*i)}s.fillStyle="rgba(255,235,215,0.18)",s.fillRect(d+3*i,f+1.5*i,p-6*i,1.6*i)}o++}s.restore()}function kx(s,t,e){let i=e/256,n=(e-20*i)/5;for(let c=0;c<5;c++){let h=10*i+c*n,u=["#ac7a45","#b98751","#a3713f","#bd8b54","#a87643"][c%5];s.fillStyle=u,s.fillRect(8*i,h,e-16*i,n+1);let d=s.createLinearGradient(0,h,0,h+n);d.addColorStop(0,"rgba(255,235,205,0.14)"),d.addColorStop(.5,"rgba(0,0,0,0)"),d.addColorStop(1,"rgba(35,18,6,0.24)"),s.fillStyle=d,s.fillRect(8*i,h,e-16*i,n);for(let f=0;f<8;f++){let p=h+(.12+t()*.76)*n,y=10*i+t()*100*i,m=(60+t()*120)*i;s.strokeStyle=t()>.5?"rgba(78,45,18,0.26)":"rgba(255,225,180,0.14)",s.lineWidth=(.8+t()*1.4)*i,s.beginPath(),s.moveTo(y,p),s.bezierCurveTo(y+m*.3,p-3*i,y+m*.6,p+3*i,y+m,p),s.stroke()}s.fillStyle="rgba(40,22,9,0.6)",s.fillRect(8*i,h+n-2*i,e-16*i,2.4*i),s.fillStyle="rgba(255,235,205,0.2)",s.fillRect(8*i,h,e-16*i,1.4*i)}s.save(),s.lineCap="butt";let r=(c,h,u,d)=>{s.strokeStyle="rgba(44,24,9,0.7)",s.lineWidth=25*i,s.beginPath(),s.moveTo(c,h),s.lineTo(u,d),s.stroke(),s.strokeStyle="#b58149",s.lineWidth=20*i,s.beginPath(),s.moveTo(c,h),s.lineTo(u,d),s.stroke(),s.strokeStyle="rgba(255,230,190,0.25)",s.lineWidth=3*i,s.beginPath(),s.moveTo(c-4*i,h-4*i),s.lineTo(u-4*i,d-4*i),s.stroke(),s.strokeStyle="rgba(60,34,12,0.5)",s.lineWidth=3*i,s.beginPath(),s.moveTo(c+5*i,h+5*i),s.lineTo(u+5*i,d+5*i),s.stroke()};r(28*i,28*i,e-28*i,e-28*i),r(e-28*i,28*i,28*i,e-28*i),s.restore();let a=24*i,o=(c,h,u,d)=>{s.fillStyle="#8f5f32",s.fillRect(c,h,u,d);let f=s.createLinearGradient(c,h,c+u,h+d);f.addColorStop(0,"rgba(255,230,190,0.24)"),f.addColorStop(.5,"rgba(0,0,0,0)"),f.addColorStop(1,"rgba(25,12,4,0.32)"),s.fillStyle=f,s.fillRect(c,h,u,d)};o(8*i,8*i,e-16*i,a),o(8*i,e-8*i-a,e-16*i,a),o(8*i,8*i,a,e-16*i),o(e-8*i-a,8*i,a,e-16*i),s.strokeStyle="rgba(35,18,6,0.72)",s.lineWidth=3*i,s.strokeRect(8*i+a,8*i+a,e-16*i-a*2,e-16*i-a*2),s.strokeStyle="rgba(255,225,180,0.22)",s.lineWidth=1.6*i,s.strokeRect(8*i+2*i,8*i+2*i,e-16*i-4*i,e-16*i-4*i),s.strokeStyle="rgba(30,15,5,0.5)",s.lineWidth=2*i,s.beginPath(),s.moveTo(8*i+a,8*i),s.lineTo(8*i+a,8*i+a),s.moveTo(e-8*i-a,e-8*i-a),s.lineTo(e-8*i,e-8*i-a),s.stroke();let l=(c,h,u,d)=>{s.fillStyle="#2c3035",s.fillRect(c,h,15*i*u,15*i*d),s.fillStyle="rgba(255,255,255,0.16)",s.fillRect(c,h,15*i*u,2*i),s.fillStyle="#8d9499",s.beginPath(),s.arc(c+5.5*i*u,h+5.5*i*d,2.6*i,0,Math.PI*2),s.fill()};l(10*i,10*i,1,1),l(e-10*i,10*i,-1,1),l(10*i,e-10*i,1,-1),l(e-10*i,e-10*i,-1,-1),s.save(),s.translate(e*.5,e*.5),s.rotate(-Math.PI/4),s.fillStyle="rgba(32,18,8,0.55)",s.fillRect(-48*i,-16*i,96*i,32*i),s.fillStyle="rgba(245,226,190,0.82)",s.font=`900 ${18*i}px "Arial Black", Impact, sans-serif`,s.textAlign="center",s.textBaseline="middle",s.fillText("B/07",0,1*i),s.restore()}function Cd(s,t,e){let i=e/256;s.fillStyle="#dedfe0",s.fillRect(0,0,e,e);let n=16*i;for(let a=0;a<e;a+=n){let o=s.createLinearGradient(a,0,a+n,0);o.addColorStop(0,"#b2b5b6"),o.addColorStop(.18,"#e4e5e4"),o.addColorStop(.46,"#fbfbf8"),o.addColorStop(.7,"#ebebe8"),o.addColorStop(.88,"#c1c4c4"),o.addColorStop(1,"#9da1a3"),s.fillStyle=o,s.fillRect(a,0,n,e)}for(let a=0;a<18;a++){let o=t()*e,l=24*i+t()*70*i,c=40*i+t()*110*i,h=s.createLinearGradient(0,l,0,l+c);h.addColorStop(0,"rgba(45,38,32,0.26)"),h.addColorStop(1,"rgba(45,38,32,0)"),s.fillStyle=h,s.fillRect(o,l,(2+t()*5)*i,c)}ah(s,t,240,[10*i,30*i,e-10*i,e-30*i],["#5e6264","#ffffff","#8f9293"],.6*i,2.6*i,.24);let r=a=>{let o=s.createLinearGradient(0,a,0,a+24*i);o.addColorStop(0,"#e2e3e0"),o.addColorStop(.35,"#b9bcbc"),o.addColorStop(1,"#85898b"),s.fillStyle=o,s.fillRect(6*i,a,e-12*i,24*i),s.fillStyle="rgba(20,22,24,0.45)",s.fillRect(6*i,a+(a<100?24:-2)*i,e-12*i,2.5*i)};r(10*i),r(e-34*i);for(let a=22*i;a<e-12*i;a+=32*i)for(let o of[22*i,e-22*i])s.fillStyle="rgba(20,22,24,0.55)",s.beginPath(),s.arc(a+1.4*i,o+1.6*i,3.6*i,0,Math.PI*2),s.fill(),s.fillStyle="#ecece8",s.beginPath(),s.arc(a,o,3*i,0,Math.PI*2),s.fill(),s.fillStyle="rgba(80,84,86,0.7)",s.beginPath(),s.arc(a+.8*i,o+.8*i,1.2*i,0,Math.PI*2),s.fill();s.fillStyle="rgba(25,28,30,0.35)",s.fillRect(110*i,34*i,3*i,e-68*i),s.fillStyle="rgba(255,255,255,0.32)",s.fillRect(113*i,34*i,2*i,e-68*i),s.fillStyle="#73787a",fl(s,102*i,118*i,22*i,26*i,3*i),s.fill(),s.fillStyle="rgba(255,255,255,0.25)",s.fillRect(105*i,121*i,16*i,3*i)}function Hx(s,t,e){let i=e/256,n=s.createLinearGradient(0,0,e,e);n.addColorStop(0,"#dfe4e6"),n.addColorStop(1,"#aeb6bb"),s.fillStyle=n,s.fillRect(0,0,e,e);let r=[[15,15,108,108],[133,15,108,108],[15,133,108,108],[133,133,108,108]],a=256/256;for(let o=0;o<r.length;o++){let[l,c,h,u]=r[o].map(g=>g*i);s.save(),fl(s,l,c,h,u,3*i),s.clip();let d=s.createLinearGradient(l,c,l+h,c+u),f=o%2===0?"#9bd3ec":"#84c4e3",p=o<2?"#4f9bc3":"#3f88b2",y=o<2?"#2c6a92":"#255a80";d.addColorStop(0,f),d.addColorStop(.48,p),d.addColorStop(1,y),s.fillStyle=d,s.fillRect(l,c,h,u),s.fillStyle="rgba(255,255,255,0.2)",s.beginPath(),s.moveTo(l-h*.25,c+u*.72),s.lineTo(l+h*.45,c-u*.1),s.lineTo(l+h*.78,c-u*.1),s.lineTo(l+h*.08,c+u*.72),s.closePath(),s.fill(),s.fillStyle="rgba(255,255,255,0.11)",s.beginPath(),s.moveTo(l+h*.08,c+u*1.02),s.lineTo(l+h*.8,c+u*.18),s.lineTo(l+h*.95,c+u*.18),s.lineTo(l+h*.23,c+u*1.02),s.closePath(),s.fill();let m=s.createLinearGradient(0,c,0,c+u*.55);m.addColorStop(0,"rgba(255,255,255,0.36)"),m.addColorStop(1,"rgba(255,255,255,0)"),s.fillStyle=m,s.beginPath(),s.ellipse(l+h*(.25+t()*.5),c+u*.16,h*.55,u*.23,0,0,Math.PI*2),s.fill(),s.fillStyle="rgba(10,30,46,0.22)",s.fillRect(l,c+u*(.68+t()*.1),h,u*.32),t()>.55&&(s.fillStyle="rgba(12,32,48,0.28)",s.fillRect(l+h*(.15+t()*.55),c+u*.08,h*.08,u*.8)),s.strokeStyle="rgba(8,26,40,0.55)",s.lineWidth=3*i,s.strokeRect(l+1.5*i,c+1.5*i,h-3*i,u-3*i),s.strokeStyle="rgba(255,255,255,0.35)",s.lineWidth=1.5*i,s.beginPath(),s.moveTo(l+3*i,c+u-3*i),s.lineTo(l+3*i,c+3*i),s.lineTo(l+h-3*i,c+3*i),s.stroke(),s.restore()}s.fillStyle="rgba(255,255,255,0.5)",s.fillRect(e*.5-1.5*i,12*i,3*i,e-24*i),s.fillRect(12*i,e*.5-1.5*i,e-24*i,3*i)}var Pd={concrete:Bx,brick:zx,wood:kx,metal:Cd,steel:Cd,glass:Hx};function Id(){let s={},e=1337;for(let i of Object.keys(Pd)){e+=101;let n=ke(e),r=bn(256),a=r.getContext("2d");Pd[i](a,n,256),Rd(a,256,.45);let o=bn(256),l=o.getContext("2d");l.drawImage(r,0,0),l.fillStyle="rgba(18,14,12,0.18)",l.fillRect(0,0,256,256);let c=ke(e+77);Ox(l,c,256),Rd(l,256,.95),s[i]={base:hn(r),cracked:hn(o)}}return s}function oh(){let t=bn(512),e=t.getContext("2d"),i=ke(9081);e.fillStyle="#7d848d",e.fillRect(0,0,512,512);let n=["#8a919a","#707780","#868d96","#989ea6","#69707a","#7a818a"];for(let r=0;r<34;r++){let a=i()*512,o=i()*512,l=30+i()*110,c=e.createRadialGradient(a,o,0,a,o,l);c.addColorStop(0,n[i()*n.length|0]),c.addColorStop(1,"rgba(0,0,0,0)"),e.globalAlpha=.3+i()*.24,e.fillStyle=c,e.beginPath(),e.arc(a,o,l,0,Math.PI*2),e.fill()}e.globalAlpha=1;for(let r=0;r<5200;r++){let a=i()*512,o=i()*512,l=i();e.fillStyle=l>.5?`rgba(226,230,234,${.06+i()*.17})`:`rgba(34,38,45,${.06+i()*.18})`;let c=.7+i()*2.2;e.fillRect(a,o,c,c)}e.fillStyle="rgba(36,40,46,0.78)",e.fillRect(0,0,5,512),e.fillRect(0,0,512,5),e.fillStyle="rgba(235,238,240,0.2)",e.fillRect(5,0,2,512),e.fillRect(0,5,512,2),e.strokeStyle="rgba(34,38,44,0.56)";for(let r=0;r<4;r++){let a=40+i()*432,o=40+i()*432,l=i()*Math.PI*2;e.lineWidth=1.2+i(),e.beginPath(),e.moveTo(a,o);for(let c=0;c<10;c++)l+=(i()-.5)*1.1,a+=Math.cos(l)*(14+i()*26),o+=Math.sin(l)*(14+i()*26),e.lineTo(a,o);e.stroke()}for(let r=0;r<5;r++){let a=60+i()*392,o=60+i()*392;e.strokeStyle=`rgba(26,29,34,${.08+i()*.07})`,e.lineWidth=7+i()*10,e.beginPath(),e.moveTo(a,o),e.quadraticCurveTo(a+80,o-35+i()*70,a+160,o+(i()-.5)*50),e.stroke()}return hn(t,{repeat:!0})}function lh(){let t=bn(1024),e=t.getContext("2d"),i=1024/2,n=1024/2;e.save(),e.strokeStyle="rgba(255,220,84,0.62)",e.lineWidth=10,e.setLineDash([46,28]),e.lineCap="butt",e.beginPath(),e.arc(i,n,480,0,Math.PI*2),e.stroke(),e.restore(),e.strokeStyle="rgba(255,220,84,0.28)",e.lineWidth=3,e.beginPath(),e.arc(i,n,446,0,Math.PI*2),e.stroke(),e.strokeStyle="rgba(243,236,223,0.18)",e.lineWidth=2,e.beginPath(),e.arc(i,n,300,0,Math.PI*2),e.stroke();for(let c=0;c<72;c++){let h=c/72*Math.PI*2,u=c%6===0,d=420,f=u?452:436;e.strokeStyle=u?"rgba(243,236,223,0.5)":"rgba(243,236,223,0.22)",e.lineWidth=u?5:2,e.beginPath(),e.moveTo(i+Math.cos(h)*d,n+Math.sin(h)*d),e.lineTo(i+Math.cos(h)*f,n+Math.sin(h)*f),e.stroke()}for(let c=0;c<4;c++){let h=c/4*Math.PI*2+Math.PI/4;e.save(),e.translate(i+Math.cos(h)*480,n+Math.sin(h)*480),e.rotate(h+Math.PI/2),e.fillStyle="rgba(255,107,31,0.82)",e.fillRect(-70,-15,140,30),e.fillStyle="rgba(12,13,16,0.9)";for(let u=-70;u<70;u+=24)e.beginPath(),e.moveTo(u,15),e.lineTo(u+12,-15),e.lineTo(u+24,-15),e.lineTo(u+12,15),e.closePath(),e.fill();e.restore()}e.fillStyle="rgba(243,236,223,0.62)",e.textAlign="center",e.textBaseline="middle",e.font='900 62px "Arial Black", Impact, sans-serif',e.fillText("DEMOLITION ZONE",i,104),e.font='700 27px "SF Mono", Menlo, monospace',e.fillStyle="rgba(255,220,84,0.6)",e.fillText("S I T E  0 7  /  K E E P  C L E A R",i,928),e.strokeStyle="rgba(243,236,223,0.38)",e.lineWidth=8;let r=46,a=95,o=[[r,r,1,1],[1024-r,r,-1,1],[r,1024-r,1,-1],[1024-r,1024-r,-1,-1]];for(let[c,h,u,d]of o)e.beginPath(),e.moveTo(c+u*a,h),e.lineTo(c,h),e.lineTo(c,h+d*a),e.stroke();return hn(t)}function ch(){let e=bn(512);e.height=96;let i=e.getContext("2d");i.clearRect(0,0,512,96);let n=(r,a)=>{i.save(),i.beginPath(),i.rect(r,0,a-r,96),i.clip(),i.fillStyle="rgba(14,15,18,0.85)",i.fillRect(r,0,a-r,96),i.fillStyle="rgba(255,196,48,0.9)";for(let o=r-96;o<a+96;o+=46)i.beginPath(),i.moveTo(o,96),i.lineTo(o+23,96),i.lineTo(o+23+96,0),i.lineTo(o+96,0),i.closePath(),i.fill();i.restore()};return n(0,128),n(384,512),i.fillStyle="rgba(245,238,226,0.84)",i.font='900 34px "Arial Black", Impact, sans-serif',i.textAlign="center",i.textBaseline="middle",i.fillText("STAGING AREA \xB7 07",512/2,96/2+2),hn(e)}function Ld(){let t=bn(128),e=t.getContext("2d"),i=e.createRadialGradient(128/2,128/2,0,128/2,128/2,128/2);return i.addColorStop(0,"rgba(255,255,255,1)"),i.addColorStop(.16,"rgba(255,244,214,0.96)"),i.addColorStop(.36,"rgba(255,170,74,0.62)"),i.addColorStop(.62,"rgba(255,92,22,0.2)"),i.addColorStop(1,"rgba(255,60,0,0)"),e.fillStyle=i,e.fillRect(0,0,128,128),hn(t)}function hh(){let s=[],e=ke(77123),i=[["#d7cfc2","#bcb3a5","#a59fd0"],["#b8c7d6","#93a6b8","#d9e2ea"],["#cfc6ba","#b1a89b","#98b7ca"],["#c9b8a9","#a89687","#8fa9bd"]],n=["#42657f","#547c98","#35556d","#6a93ad","#7fa5bb","#2c485d"];for(let r=0;r<4;r++){let a=bn(256),o=a.getContext("2d"),l=o.createLinearGradient(0,0,0,256);l.addColorStop(0,i[r][0]),l.addColorStop(.55,i[r][1]),l.addColorStop(1,i[r][2]),o.fillStyle=l,o.fillRect(0,0,256,256);for(let h=0;h<256;h+=32)o.fillStyle="rgba(255,255,255,0.22)",o.fillRect(0,h,256,3),o.fillStyle="rgba(30,36,44,0.18)",o.fillRect(0,h+28,256,4);for(let h=0;h<8;h++)for(let u=0;u<6;u++){let d=11+u*40,f=8+h*32;o.fillStyle="rgba(34,40,48,0.5)",o.fillRect(d-1.5,f-1.5,25,20);let p=o.createLinearGradient(d,f,d+22,f+17),y=n[e()*n.length|0];p.addColorStop(0,"#a9cce0"),p.addColorStop(.35,y),p.addColorStop(1,"#1f3a4f"),o.fillStyle=p,o.fillRect(d,f,22,17),e()>.45&&(o.fillStyle="rgba(255,255,255,0.22)",o.beginPath(),o.moveTo(d,f+13),o.lineTo(d+12,f),o.lineTo(d+17,f),o.lineTo(d+5,f+13),o.closePath(),o.fill()),o.fillStyle="rgba(20,34,46,0.45)",o.fillRect(d+10,f,2,17),o.fillRect(d,f+8,22,2)}let c=o.createLinearGradient(0,230,0,256);c.addColorStop(0,"rgba(0,0,0,0)"),c.addColorStop(1,"rgba(20,26,34,0.35)"),o.fillStyle=c,o.fillRect(0,230,256,26),s.push(hn(a))}return s}function uh(){let t=bn(256),e=t.getContext("2d"),i=ke(4411),n=e.createLinearGradient(0,0,256,256);n.addColorStop(0,"#3f93b8"),n.addColorStop(.5,"#2e7da3"),n.addColorStop(1,"#3a8eb4"),e.fillStyle=n,e.fillRect(0,0,256,256);for(let r=0;r<26;r++){let a=i()*256,o=3+i()*7,l=60+i()*120,c=i()*256;e.strokeStyle=r%3===0?"rgba(224,245,255,0.42)":"rgba(18,67,94,0.3)",e.lineWidth=1+i()*2.4,e.beginPath();for(let h=0;h<=20;h++){let u=c+h/20*l,d=a+Math.sin(h/20*Math.PI*2+r)*o;h===0?e.moveTo(u%256,d):e.lineTo(u,d)}e.stroke()}for(let r=0;r<110;r++)e.fillStyle=`rgba(240,252,255,${.12+i()*.35})`,e.fillRect(i()*256,i()*256,1.5+i()*3,1);return hn(t,{repeat:!0})}function dh(){let e=document.createElement("canvas");e.width=256,e.height=512;let i=e.getContext("2d"),n=ke(8812);i.fillStyle="#636a73",i.fillRect(0,0,256,512);for(let r=0;r<4200;r++){let a=n();i.fillStyle=a>.5?`rgba(225,230,235,${.04+n()*.11})`:`rgba(24,28,34,${.05+n()*.13})`;let o=.7+n()*2.4;i.fillRect(n()*256,n()*512,o,o)}for(let r=0;r<10;r++){let a=n()*256,o=n()*512,l=30+n()*70,c=i.createRadialGradient(a,o,0,a,o,l);c.addColorStop(0,"rgba(118,126,136,0.22)"),c.addColorStop(1,"rgba(0,0,0,0)"),i.fillStyle=c,i.fillRect(a-l,o-l,l*2,l*2)}i.fillStyle="rgba(238,234,222,0.88)",i.fillRect(14,0,7,512),i.fillRect(235,0,7,512),i.fillStyle="rgba(244,196,62,0.92)";for(let r=20;r<512;r+=148)i.fillRect(256/2-5,r,10,92);return i.fillStyle="rgba(24,28,34,0.45)",i.fillRect(0,507,256,5),i.fillStyle="rgba(235,238,240,0.14)",i.fillRect(0,504,256,2),hn(e)}function Dd(){let s=bn(128);s.height=32;let t=s.getContext("2d");t.fillStyle="#17191c",t.fillRect(0,0,128,32),t.fillStyle="#ffc933";for(let i=-48;i<160;i+=32)t.beginPath(),t.moveTo(i,32),t.lineTo(i+16,32),t.lineTo(i+32,0),t.lineTo(i+16,0),t.closePath(),t.fill();let e=hn(s);return e.wrapS=In,e.repeat.set(2,1),e}var pl=class{constructor(){this.ctx=null,this.master=null,this.noiseBuffer=null,this.muted=!1,this.lastBreak=0}get ready(){return!!(this.ctx&&this.master)&&this.ctx.state==="running"}init(){if(this.ctx)return;let t=window.AudioContext||window.webkitAudioContext;if(t)try{this.ctx=new t;let e=this.ctx,i=e.createDynamicsCompressor();i.threshold.value=-16,i.knee.value=22,i.ratio.value=9,i.attack.value=.004,i.release.value=.22,this.master=e.createGain(),this.master.gain.value=this.muted?0:.6,this.master.connect(i),i.connect(e.destination);let n=e.sampleRate*2,r=e.createBuffer(1,n,e.sampleRate),a=r.getChannelData(0);for(let o=0;o<n;o++)a[o]=Math.random()*2-1;this.noiseBuffer=r}catch{this.ctx=null,this.master=null}}resume(){this.init(),this.ctx&&this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{})}setMuted(t){return this.muted=!!t,this.master&&this.ctx&&this.master.gain.setTargetAtTime(this.muted?0:.6,this.ctx.currentTime,.02),this.muted}toggleMute(){return this.setMuted(!this.muted)}_noise({t,dur:e=.4,gain:i=.4,type:n="lowpass",f0:r=1200,f1:a=200,q:o=.7,attack:l=.008}){let c=this.ctx,h=c.createBufferSource();h.buffer=this.noiseBuffer,h.loop=!0;let u=c.createBiquadFilter();u.type=n,u.Q.value=o;let d=t??c.currentTime;u.frequency.setValueAtTime(Math.max(20,r),d),u.frequency.exponentialRampToValueAtTime(Math.max(20,a),d+e);let f=c.createGain();f.gain.setValueAtTime(1e-4,d),f.gain.exponentialRampToValueAtTime(Math.max(2e-4,i),d+Math.min(l,e*.3)),f.gain.exponentialRampToValueAtTime(1e-4,d+e),h.connect(u),u.connect(f),f.connect(this.master),h.start(d,Math.random()*1.2),h.stop(d+e+.04)}_osc({t,type:e="sine",f0:i=120,f1:n=40,dur:r=.5,gain:a=.4,attack:o=.006}){let l=this.ctx,c=l.createOscillator();c.type=e;let h=t??l.currentTime;c.frequency.setValueAtTime(Math.max(10,i),h),c.frequency.exponentialRampToValueAtTime(Math.max(10,n),h+r);let u=l.createGain();u.gain.setValueAtTime(1e-4,h),u.gain.exponentialRampToValueAtTime(Math.max(2e-4,a),h+Math.min(o,r*.3)),u.gain.exponentialRampToValueAtTime(1e-4,h+r),c.connect(u),u.connect(this.master),c.start(h),c.stop(h+r+.03)}_click(t,e=900,i=.18,n=.035){this._osc({t,type:"triangle",f0:e,f1:e*.55,dur:n,gain:i,attack:.002}),this._noise({t,dur:n*1.4,gain:i*.7,type:"bandpass",f0:e*2.4,f1:e,q:1.4,attack:.001})}fire(){if(!this.ready)return;let t=this.ctx.currentTime;this._noise({t,dur:.34,gain:.38,type:"bandpass",f0:1700,f1:260,q:.8}),this._noise({t,dur:.09,gain:.2,type:"highpass",f0:3200,f1:900,q:.6,attack:.002}),this._osc({t,type:"sine",f0:165,f1:42,dur:.3,gain:.55}),this._osc({t,type:"square",f0:92,f1:58,dur:.11,gain:.07}),this._noise({t:t+.07,dur:.55,gain:.12,type:"lowpass",f0:1e3,f1:160,q:.5,attack:.06})}explosion(t=0,e=1){if(!this.ready)return;let i=Math.min(1,1/(1+t*t*.011))*e;if(i<.02)return;let n=this.ctx.currentTime+Math.min(.09,t*.004);this._noise({t:n,dur:.1,gain:.5*i,type:"bandpass",f0:2200,f1:700,q:.6,attack:.002}),this._noise({t:n,dur:.72,gain:.85*i,type:"lowpass",f0:1750,f1:80,q:.5}),this._osc({t:n,type:"sine",f0:108,f1:31,dur:.72,gain:.85*i}),this._osc({t:n,type:"triangle",f0:66,f1:26,dur:.95,gain:.36*i}),this._noise({t:n+.16,dur:.55,gain:.22*i,type:"bandpass",f0:900,f1:190,q:.9,attack:.03})}breakBlock(t=.25){if(!this.ready)return;let e=performance.now();if(e-this.lastBreak<42)return;this.lastBreak=e;let i=this.ctx.currentTime,n=Math.min(.42,t);this._noise({t:i,dur:.15,gain:n,type:"bandpass",f0:520,f1:170,q:.9,attack:.003}),this._osc({t:i,type:"sine",f0:120,f1:54,dur:.13,gain:n*.65})}collapse(t=1){if(!this.ready)return;let e=this.ctx.currentTime,i=Math.min(.8,.35+t*.05);this._noise({t:e,dur:1,gain:i,type:"lowpass",f0:480,f1:70,q:.7,attack:.04}),this._osc({t:e+.02,type:"sine",f0:68,f1:28,dur:.85,gain:i*.8});for(let n=0;n<4;n++)this._noise({t:e+.12+n*.12+Math.random()*.05,dur:.15,gain:i*(.35+Math.random()*.3),type:"bandpass",f0:420+Math.random()*380,f1:160,q:1,attack:.004})}reload(t=1.55){if(!this.ready)return;let e=this.ctx.currentTime;this._click(e+.06,760,.2,.045),this._osc({t:e+.1,type:"sawtooth",f0:72,f1:105,dur:.34,gain:.055,attack:.04}),this._noise({t:e+.1,dur:.34,gain:.06,type:"bandpass",f0:480,f1:720,q:2,attack:.04}),this._click(e+Math.max(.35,t-.24),520,.22,.055),this._click(e+Math.max(.4,t-.1),980,.26,.04),this._osc({t:e+Math.max(.4,t-.14),type:"sine",f0:180,f1:96,dur:.14,gain:.2})}empty(){this.ready&&this._click(this.ctx.currentTime,380,.16,.03)}jump(){this.ready&&this._noise({t:this.ctx.currentTime,dur:.16,gain:.08,type:"highpass",f0:680,f1:300,q:.6,attack:.02})}land(t=1){if(!this.ready)return;let e=this.ctx.currentTime;this._osc({t:e,type:"sine",f0:96,f1:44,dur:.16,gain:.3*t}),this._noise({t:e,dur:.13,gain:.14*t,type:"lowpass",f0:520,f1:140,q:.5,attack:.003})}hurt(){if(!this.ready)return;let t=this.ctx.currentTime;this._osc({t,type:"sawtooth",f0:150,f1:60,dur:.24,gain:.18}),this._noise({t,dur:.22,gain:.2,type:"lowpass",f0:700,f1:160,q:.6,attack:.004})}nailShot(){if(!this.ready)return;let t=this.ctx.currentTime;this._noise({t,dur:.07,gain:.24,type:"bandpass",f0:2400,f1:700,q:.7,attack:.001}),this._noise({t,dur:.04,gain:.15,type:"highpass",f0:4200,f1:1500,q:.6,attack:.001}),this._osc({t,type:"square",f0:190,f1:70,dur:.06,gain:.12}),this._osc({t,type:"triangle",f0:320,f1:130,dur:.05,gain:.08})}grenadeLaunch(){if(!this.ready)return;let t=this.ctx.currentTime;this._osc({t,type:"sine",f0:118,f1:46,dur:.24,gain:.55}),this._noise({t,dur:.2,gain:.24,type:"lowpass",f0:950,f1:180,q:.7,attack:.004}),this._click(t+.02,520,.12,.035)}weaponSwitch(){if(!this.ready)return;let t=this.ctx.currentTime;this._click(t,620,.1,.03),this._noise({t:t+.02,dur:.1,gain:.08,type:"bandpass",f0:900,f1:420,q:1.2,attack:.01})}enemyShot(t=!1){if(!this.ready)return;let e=this.ctx.currentTime,i=t?120:190;this._osc({t:e,type:"sawtooth",f0:i*1.7,f1:i*.55,dur:t?.3:.2,gain:t?.18:.12}),this._osc({t:e,type:"sine",f0:i,f1:i*.45,dur:.22,gain:t?.25:.16}),this._noise({t:e,dur:.16,gain:t?.16:.1,type:"bandpass",f0:t?700:1300,f1:260,q:1,attack:.004})}enemyDown(){if(!this.ready)return;let t=this.ctx.currentTime;this._osc({t,type:"sawtooth",f0:520,f1:110,dur:.28,gain:.14}),this._click(t+.02,1200,.12,.04),this._noise({t:t+.04,dur:.25,gain:.16,type:"lowpass",f0:1300,f1:200,q:.6,attack:.004})}enemySpawn(t=!1){if(!this.ready)return;let e=this.ctx.currentTime,i=t?190:300;this._osc({t:e,type:"sawtooth",f0:i*1.5,f1:i*.7,dur:.32,gain:t?.16:.1}),this._osc({t:e,type:"sine",f0:i*.5,f1:i*.35,dur:.36,gain:t?.28:.18}),this._noise({t:e,dur:.32,gain:t?.18:.12,type:"bandpass",f0:520,f1:160,q:.9,attack:.02})}enemyAlert(t=!1){if(!this.ready)return;let e=this.ctx.currentTime,i=t?420:620;for(let n=0;n<3;n++)this._click(e+n*.13,i+n*40,t?.16:.1,.035);this._osc({t:e,type:"triangle",f0:i*.5,f1:i*.42,dur:.42,gain:.07,attack:.01})}laserShot(){if(!this.ready)return;let t=this.ctx.currentTime;this._osc({t,type:"sawtooth",f0:1320,f1:880,dur:.08,gain:.055,attack:.002}),this._osc({t,type:"square",f0:660,f1:440,dur:.07,gain:.035,attack:.002}),this._noise({t,dur:.055,gain:.05,type:"highpass",f0:3600,f1:2400,q:.7,attack:.001})}seekerLaunch(){if(!this.ready)return;let t=this.ctx.currentTime;this._noise({t,dur:.42,gain:.26,type:"bandpass",f0:500,f1:1800,q:.7,attack:.012}),this._osc({t,type:"sawtooth",f0:150,f1:420,dur:.34,gain:.14,attack:.01}),this._click(t+.02,520,.12,.035)}armBarrel(){if(!this.ready)return;let t=this.ctx.currentTime;this._click(t,1320,.16,.03),this._click(t+.07,1760,.13,.03)}win(){if(!this.ready)return;let t=this.ctx.currentTime;[523.25,659.25,783.99,1046.5,1318.5].forEach((i,n)=>{this._osc({t:t+.1+n*.12,type:"triangle",f0:i,f1:i,dur:.6,gain:.19,attack:.012}),this._osc({t:t+.1+n*.12,type:"sine",f0:i*.5,f1:i*.5,dur:.5,gain:.08,attack:.012})}),this._noise({t:t+.1,dur:1.3,gain:.06,type:"highpass",f0:5200,f1:7e3,q:.5,attack:.2})}lose(){if(!this.ready)return;let t=this.ctx.currentTime;[196,155.56,123.47,98].forEach((i,n)=>{this._osc({t:t+n*.16,type:"sawtooth",f0:i,f1:i*.94,dur:.42,gain:.13,attack:.015})}),this._noise({t:t+.5,dur:.7,gain:.28,type:"lowpass",f0:900,f1:80,q:.6}),this._osc({t:t+.5,type:"sine",f0:82,f1:28,dur:.8,gain:.5})}uiClick(){this.ready&&this._click(this.ctx.currentTime,880,.12,.028)}};var Nd=new Map;function Ud(s){if(s instanceof Ut)return s;let t=Nd.get(s);return t||(t=new Ut(s),Nd.set(s,t)),t}var de=ke(424242),z=(s,t)=>s+de()*(t-s),ni=new L,De=new L,ml=class{constructor(t,{max:e=600,additive:i=!1,softness:n=.12,renderOrder:r=5}={}){this.max=e,this.cursor=0,this.positions=new Float32Array(e*3),this.colors=new Float32Array(e*3),this.sizes=new Float32Array(e),this.alphas=new Float32Array(e),this.geometry=new Ie;let a=new ci(this.positions,3),o=new ci(this.colors,3),l=new ci(this.sizes,1),c=new ci(this.alphas,1);a.setUsage(Ys),o.setUsage(Ys),l.setUsage(Ys),c.setUsage(Ys),this.geometry.setAttribute("position",a),this.geometry.setAttribute("aColor",o),this.geometry.setAttribute("aSize",l),this.geometry.setAttribute("aAlpha",c),this.material=new _i({uniforms:{uScale:{value:600},uSoftness:{value:n}},vertexShader:`
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 1.0, 760.0);
          vColor = aColor;
          vAlpha = aAlpha;
        }
      `,fragmentShader:`
        uniform float uSoftness;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float a = (1.0 - smoothstep(uSoftness, 0.5, d)) * vAlpha;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vColor, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,transparent:!0,depthWrite:!1,depthTest:!0,blending:i?me:zn}),this.points=new Ar(this.geometry,this.material),this.points.frustumCulled=!1,this.points.renderOrder=r,t.add(this.points),this.pool=[];for(let h=0;h<e;h++)this.pool.push({active:!1,pos:new L,vel:new L,c0:new Ut,c1:new Ut,age:0,life:1,size0:1,size1:1,alpha0:1,alpha1:0,gravity:0,drag:0,floorClamp:-1/0,bounce:0,sizePow:.65})}emit(t){let e=null;for(let i=0;i<this.max;i++){let n=(this.cursor+i)%this.max;if(!this.pool[n].active){e=this.pool[n],this.cursor=(n+1)%this.max;break}}return e||(e=this.pool[this.cursor],this.cursor=(this.cursor+1)%this.max),e.active=!0,e.age=0,e.life=t.life??1,e.pos.copy(t.pos),t.vel?e.vel.copy(t.vel):e.vel.set(0,0,0),e.size0=t.size0??1,e.size1=t.size1??e.size0,e.alpha0=t.alpha0??1,e.alpha1=t.alpha1??0,e.gravity=t.gravity??0,e.drag=t.drag??0,e.floorClamp=t.floorClamp??-1/0,e.bounce=t.bounce??0,e.sizePow=t.sizePow??.65,e.c0.copy(Ud(t.color0??16777215)),e.c1.copy(Ud(t.color1??t.color0??16777215)),e}update(t){let e=this.positions,i=this.colors,n=this.sizes,r=this.alphas;for(let a=0;a<this.max;a++){let o=this.pool[a],l=a*3;if(!o.active){r[a]=0,n[a]=0;continue}if(o.age+=t,o.age>=o.life){o.active=!1,r[a]=0,n[a]=0;continue}let c=o.age/o.life;o.vel.y+=o.gravity*t,o.drag>0&&o.vel.multiplyScalar(Math.exp(-o.drag*t)),o.pos.addScaledVector(o.vel,t),o.pos.y<o.floorClamp&&(o.pos.y=o.floorClamp,o.vel.y<0&&(o.vel.y=0)),o.bounce>0&&o.pos.y<.035&&(o.pos.y=.035,o.vel.y<0&&(o.vel.y=-o.vel.y*o.bounce,o.vel.x*=.62,o.vel.z*=.62,o.vel.y<.25&&(o.vel.y=0)));let h=Math.pow(c,o.sizePow);n[a]=o.size0+(o.size1-o.size0)*h,r[a]=o.alpha0+(o.alpha1-o.alpha0)*c,e[l]=o.pos.x,e[l+1]=o.pos.y,e[l+2]=o.pos.z,i[l]=o.c0.r+(o.c1.r-o.c0.r)*c,i[l+1]=o.c0.g+(o.c1.g-o.c0.g)*c,i[l+2]=o.c0.b+(o.c1.b-o.c0.b)*c}this.geometry.attributes.position.needsUpdate=!0,this.geometry.attributes.aColor.needsUpdate=!0,this.geometry.attributes.aSize.needsUpdate=!0,this.geometry.attributes.aAlpha.needsUpdate=!0}clear(){for(let t of this.pool)t.active=!1;this.alphas.fill(0),this.sizes.fill(0),this.geometry.attributes.aAlpha.needsUpdate=!0,this.geometry.attributes.aSize.needsUpdate=!0}},fh=class{constructor(t,e=280){this.max=e,this.cursor=0,this.group=new qt,this.group.name="debris",t.add(this.group),this.geometry=new Jt(1,1,1),this.materials=new Map,this.groundFn=()=>0,this.items=[];for(let i=0;i<e;i++){let n=new ot(this.geometry,this._material("#888888"));n.visible=!1,n.castShadow=!0,n.receiveShadow=!1,this.group.add(n),this.items.push({mesh:n,active:!1,vel:new L,ang:new L,age:0,life:1,baseScale:new L(1,1,1),restY:.1,resting:!1})}}_material(t){let e=this.materials.get(t);return e||(e=new nt({color:t,roughness:.88,metalness:.04}),this.materials.set(t,e)),e}spawn({x:t,y:e,z:i,vx:n,vy:r,vz:a,sx:o,sy:l,sz:c,color:h,life:u=3.4,rx:d=de()*6,ry:f=de()*6,rz:p=de()*6}){let y=this.items[this.cursor];this.cursor=(this.cursor+1)%this.max;let m=y.mesh;m.visible=!0,m.material=this._material(h),m.position.set(t,e,i),m.rotation.set(d,f,p),m.scale.set(o,l,c),y.baseScale.set(o,l,c),y.restY=Math.max(o,l,c)*.36,y.vel.set(n,r,a),y.ang.set(z(-9,9),z(-9,9),z(-9,9)),y.age=0,y.life=u*z(.8,1.2),y.active=!0,y.resting=!1}burstBlock(t,e=0,i=0,n=4,r=1,a=null){let o=a||ta[t.type].chunkColors,l=t.mesh.position.x,c=t.mesh.position.y,h=t.mesh.position.z;for(let u=0;u<n;u++){let d=z(-1,1),f=z(-.3,1),p=z(-1,1),y=Math.hypot(d,p)||1,m=z(2.2,7.2)*r,g=z(.14,.32);this.spawn({x:l+z(-.55,.55),y:c+z(-.55,.55),z:h+z(-.55,.55),vx:d/y*m+e*z(1.5,5)*r,vy:f*m*.75+z(1.2,4.4)*r,vz:p/y*m+i*z(1.5,5)*r,sx:g*z(.7,1.5),sy:g*z(.45,1.15),sz:g*z(.7,1.4),color:o[de()*o.length|0],life:3.6})}}collapseImpact(t,e){let i=ta[e].chunkColors,n=4+(de()*3|0);for(let r=0;r<n;r++){let a=de()*Math.PI*2,o=z(1.6,4.6),l=z(.12,.28);this.spawn({x:t.x+z(-.4,.4),y:Math.max(.2,t.y),z:t.z+z(-.4,.4),vx:Math.cos(a)*o,vy:z(1.2,3.6),vz:Math.sin(a)*o,sx:l*z(.7,1.4),sy:l*z(.5,1),sz:l*z(.7,1.3),color:i[de()*i.length|0],life:3})}}carBurst(t){let e=t.spec.palette,i=t.pos,n=t.half.x,r=t.half.y,a=t.half.z,o=18;for(let l=0;l<o;l++){let c=de()*Math.PI*2,h=z(3.5,11.5),u=z(2.4,9.5),f=l<6?z(.42,.78):z(.2,.46),p=l<2?"#17181b":e[de()*e.length|0];this.spawn({x:i.x+z(-n,n)*.8,y:i.y+z(-r,r)*.8,z:i.z+z(-a,a)*.8,vx:Math.cos(c)*h+t.vel.x*.35,vy:u+t.vel.y*.3,vz:Math.sin(c)*h+t.vel.z*.35,sx:f*z(.65,1.5),sy:f*z(.35,.9),sz:f*z(.65,1.6),color:p,life:4.6})}}enemyBurst(t,e=1){let i=["#2b3037","#ff9a36","#ff5a2a","#8d949a","#1c1f22","#ffd28a"];for(let r=0;r<10;r++){let a=de()*Math.PI*2,o=z(2.5,8.5)*e,l=z(.14,.34)*e;this.spawn({x:t.x+z(-.35,.35),y:t.y+z(-.25,.3),z:t.z+z(-.35,.35),vx:Math.cos(a)*o,vy:z(1.8,6.5)*e,vz:Math.sin(a)*o,sx:l*z(.7,1.5),sy:l*z(.4,1),sz:l*z(.7,1.5),color:i[de()*i.length|0],life:2.8})}}update(t){for(let e of this.items){if(!e.active)continue;let i=e.mesh;if(e.age+=t,e.age>=e.life){e.active=!1,i.visible=!1;continue}if(!e.resting){e.vel.y-=23*t,i.position.addScaledVector(e.vel,t),i.rotation.x+=e.ang.x*t,i.rotation.y+=e.ang.y*t,i.rotation.z+=e.ang.z*t;let a=this.groundFn(i.position.x,i.position.z)+e.restY;i.position.y<a&&(i.position.y=a,e.vel.y<0&&(e.vel.y=-e.vel.y*.32,e.vel.x*=.62,e.vel.z*=.62,e.ang.multiplyScalar(.6),Math.abs(e.vel.y)<.9&&(e.vel.y=0,e.resting=!0,i.rotation.x=Math.round(i.rotation.x/(Math.PI/2))*(Math.PI/2),i.rotation.z=Math.round(i.rotation.z/(Math.PI/2))*(Math.PI/2))))}let n=e.life-e.age,r=n<.65?Math.max(0,n/.65):1;i.scale.copy(e.baseScale).multiplyScalar(r)}}clear(){for(let t of this.items)t.active=!1,t.mesh.visible=!1}},gl=class{constructor(t,e){this.scene=t,this.glowTexture=e,this.smoke=new ml(t,{max:560,additive:!1,softness:.06,renderOrder:4}),this.fire=new ml(t,{max:760,additive:!0,softness:.14,renderOrder:6}),this.debris=new fh(t,280),this.rings=[];let i=new Xi(.8,1,72);i.rotateX(-Math.PI/2);for(let r=0;r<10;r++){let a=new Ze({color:16757850,transparent:!0,opacity:0,blending:me,depthWrite:!1,side:$e,fog:!1}),o=new ot(i,a);o.visible=!1,o.renderOrder=3,t.add(o),this.rings.push({mesh:o,mat:a,active:!1,age:0,life:0,delay:0,s0:1,s1:1,alpha:1})}this.flashes=[];for(let r=0;r<7;r++){let a=new Qe({map:e,color:16756832,blending:me,transparent:!0,opacity:0,depthWrite:!1,depthTest:!0,fog:!1}),o=new hi(a);o.visible=!1,o.renderOrder=7,t.add(o),this.flashes.push({sprite:o,mat:a,active:!1,age:0,life:.25,s0:2,s1:8,alpha:1})}this.lights=[];for(let r=0;r<4;r++){let a=new Fr(16751429,0,34,2);a.position.set(0,-50,0),t.add(a),this.lights.push({light:a,active:!1,age:0,life:.4,peak:0})}this.lightCursor=0,this.ringCursor=0,this.flashCursor=0,this.pixelScale=600,this.tracers=[],this.tracerCursor=0;let n=new Jt(1,1,1);for(let r=0;r<10;r++){let a=new Ze({color:16769446,transparent:!0,opacity:0,blending:me,depthWrite:!1,fog:!1}),o=new ot(n,a);o.visible=!1,o.frustumCulled=!1,o.renderOrder=8,t.add(o),this.tracers.push({mesh:o,mat:a,active:!1,age:0,life:.07})}}setViewport(t,e){let i=Ke.degToRad(t.fov);this.pixelScale=e/(2*Math.tan(i/2)),this.smoke.material.uniforms.uScale.value=this.pixelScale,this.fire.material.uniforms.uScale.value=this.pixelScale}explosion(t,e=5.6,i={}){let n=e/5.6,r=i.power??1,a=i.light!==!1&&n>1.15?1.15:1,o=ni,l=Math.round(20*a);for(let d=0;d<l;d++){let f=de()*2-1,p=de()*Math.PI*2,y=Math.sqrt(1-f*f),m=y*Math.cos(p),g=f;g=g*.75+.25;let _=y*Math.sin(p),w=z(2.4,8.8)*Math.sqrt(n)*r,v=z(.1,.6)*n;this.fire.emit({pos:o.set(t.x+m*v,Math.max(.15,t.y+Math.abs(g)*v*.7),t.z+_*v),vel:De.set(m*w,Math.max(.25,g)*w*.82+1.2,_*w),life:z(.36,.78),size0:z(.8,1.55)*n,size1:z(1.9,3.3)*n,color0:d%5===0?"#ffd489":d%2===0?"#ff9a36":"#f27a1e",color1:d%4===0?"#e84a08":"#b72600",alpha0:.48,alpha1:0,gravity:1.8,drag:3.1,floorClamp:.1,sizePow:.55})}for(let d=0;d<4;d++){let f=de()*Math.PI*2,p=z(.1,.9),y=z(5,11);this.fire.emit({pos:o.set(t.x,Math.max(.2,t.y+.1),t.z),vel:De.set(Math.cos(f)*y,p*y,Math.sin(f)*y),life:z(.22,.42),size0:z(.9,1.4)*n,size1:z(1.8,2.5)*n,color0:"#ffc66e",color1:"#ff4a0c",alpha0:.62,alpha1:0,drag:4.2,sizePow:.5})}let c=Math.round(30*a);for(let d=0;d<c;d++){let f=de()*2-1,p=de()*Math.PI*2,y=Math.sqrt(1-f*f),m=y*Math.cos(p),g=Math.abs(f)*.88+.08,_=y*Math.sin(p),w=z(7,19)*Math.sqrt(n)*r;this.fire.emit({pos:o.set(t.x+m*.3,Math.max(.2,t.y+g*.3),t.z+_*.3),vel:De.set(m*w,g*w,_*w),life:z(.38,1),size0:z(.1,.2),size1:.03,color0:"#fff0b8",color1:"#ff6414",alpha0:1,alpha1:0,gravity:-21,drag:.35,bounce:.32,sizePow:.5})}let h=Math.round(22*a);for(let d=0;d<h;d++){let f=de()*Math.PI*2,p=z(.15,1),y=z(1.4,4.8)*n*r,m=z(.2,1.2)*n,g=Math.max(.25,t.y+z(-.2,.8)*n);this.smoke.emit({pos:o.set(t.x+Math.cos(f)*m,g,t.z+Math.sin(f)*m),vel:De.set(Math.cos(f)*y,p*y*.9+.7,Math.sin(f)*y),life:z(1.35,2.7),size0:z(.9,1.6)*n,size1:z(3.6,5.4)*n,color0:d%4===0?"#6e625b":"#4a413d",color1:d%3===0?"#9b8c80":"#6f645e",alpha0:.55,alpha1:0,gravity:.65,drag:1.65,floorClamp:.15,sizePow:.7})}for(let d=0;d<12;d++){let f=de()*Math.PI*2,p=z(4.5,9)*Math.sqrt(n);this.smoke.emit({pos:o.set(t.x+Math.cos(f)*.5,Math.max(.18,.2+z(0,.3)),t.z+Math.sin(f)*.5),vel:De.set(Math.cos(f)*p,z(.2,.8),Math.sin(f)*p),life:z(.9,1.6),size0:z(.8,1.3),size1:z(3,4.2)*n,color0:"#b7a18d",color1:"#847770",alpha0:.36,alpha1:0,gravity:.15,drag:2.4,floorClamp:.14,sizePow:.62})}this._triggerRing(t.x,.055,t.z,0,.42,.5,e*1.42,.5,16751679),this._triggerRing(t.x,.065,t.z,.06,.7,.3,e*.92,.25,16761978),this._triggerFlash(t.x,Math.max(.7,t.y+.55),t.z,.2,1.5*n,e*.85,.22,16742954);let u=this.lights[this.lightCursor];this.lightCursor=(this.lightCursor+1)%this.lights.length,u.active=!0,u.age=0,u.life=.42,u.peak=620*n*(i.power??1),u.light.position.set(t.x,Math.max(.8,t.y+.9),t.z),u.light.color.set(16751429),u.light.intensity=u.peak}_triggerRing(t,e,i,n,r,a,o,l,c){let h=this.rings[this.ringCursor];this.ringCursor=(this.ringCursor+1)%this.rings.length,h.active=!0,h.age=0,h.life=r,h.delay=n,h.s0=a,h.s1=o,h.alpha=l,h.mesh.position.set(t,e,i),h.mesh.scale.setScalar(a),h.mat.color.set(c),h.mat.opacity=0,h.mesh.visible=!1}_triggerFlash(t,e,i,n,r,a,o,l=16756832){let c=this.flashes[this.flashCursor];this.flashCursor=(this.flashCursor+1)%this.flashes.length,c.active=!0,c.age=0,c.life=n,c.s0=r,c.s1=a,c.alpha=o,c.mat.color.set(l),c.sprite.position.set(t,e,i),c.sprite.scale.setScalar(r),c.mat.opacity=o,c.sprite.visible=!0}setGroundProvider(t){this.debris.groundFn=t}burning(t,e,i=.5){let n=t.y+e.y*(.55+de()*.25),r=t.x+z(-e.x*.45,e.x*.45),a=t.z+z(-e.z*.5,e.z*.5);this.smoke.emit({pos:ni.set(r,n,a),vel:De.set(z(-.3,.3),z(1.2,2.4),z(-.3,.3)),life:z(.55,1),size0:z(.3,.5),size1:z(1.2,2),color0:"#3a3532",color1:"#7a7068",alpha0:.42,alpha1:0,gravity:1.1,drag:1.1,floorClamp:.12,sizePow:.7}),de()<.55+i*.35&&this.fire.emit({pos:ni.set(r,n,a),vel:De.set(z(-.5,.5),z(1.2,2.8),z(-.5,.5)),life:z(.25,.45),size0:z(.45,.7)*(.8+i*.5),size1:z(.9,1.4)*(.8+i*.5),color0:"#ffb55a",color1:"#e8430a",alpha0:.55,alpha1:0,drag:1.5,sizePow:.55})}dustPuff(t,e=1){for(let i=0;i<3;i++){let n=de()*Math.PI*2,r=z(.4,1.6)*e;this.smoke.emit({pos:ni.set(t.x+z(-.35,.35)*e,Math.max(.12,t.y),t.z+z(-.35,.35)*e),vel:De.set(Math.cos(n)*r,z(.5,1.6),Math.sin(n)*r),life:z(.5,.95),size0:z(.35,.55)*e,size1:z(1.4,2.1)*e,color0:"#c6bbae",color1:"#8b8179",alpha0:.3,alpha1:0,gravity:.15,drag:2.2,floorClamp:.1,sizePow:.68})}}waterSplash(t,e=1){let i=Math.round(16*Math.min(1.6,e));for(let n=0;n<i;n++){let r=de()*Math.PI*2,a=z(.15,.95)*e,o=z(1.2,4.6)*e;this.smoke.emit({pos:ni.set(t.x+Math.cos(r)*a,t.y+.08,t.z+Math.sin(r)*a),vel:De.set(Math.cos(r)*o,z(3.2,8.2)*Math.sqrt(e),Math.sin(r)*o),life:z(.5,.95),size0:z(.18,.34)*e,size1:z(.08,.16)*e,color0:"#eefaff",color1:"#78bcdd",alpha0:.82,alpha1:0,gravity:-18,drag:.5,bounce:.12,sizePow:.5})}for(let n=0;n<7;n++){let r=de()*Math.PI*2,a=z(.1,.7)*e;this.smoke.emit({pos:ni.set(t.x+Math.cos(r)*a,t.y+.1,t.z+Math.sin(r)*a),vel:De.set(Math.cos(r)*z(.5,1.8),z(.2,.9),Math.sin(r)*z(.5,1.8)),life:z(.7,1.3),size0:z(.5,.8)*e,size1:z(1.8,2.8)*e,color0:"#e2f5fd",color1:"#8dc3da",alpha0:.34,alpha1:0,gravity:.15,drag:1.8,floorClamp:t.y+.02,sizePow:.65})}this._triggerRing(t.x,wt.water+.03,t.z,0,.55,.35,2.6*e,.46,13496063),this._triggerRing(t.x,wt.water+.035,t.z,.08,.85,.2,1.5*e,.26,10475248)}tracer(t,e){let i=this.tracers[this.tracerCursor];this.tracerCursor=(this.tracerCursor+1)%this.tracers.length;let n=t.distanceTo(e);n<.2||(i.active=!0,i.age=0,i.life=.062,i.mesh.position.copy(t).add(e).multiplyScalar(.5),i.mesh.lookAt(e),i.mesh.scale.set(.028,.028,n),i.mat.opacity=.85,i.mesh.visible=!0)}impactSparks(t,e="#ffd28a",i=1){for(let n=0;n<5;n++){let r=de()*Math.PI*2,a=z(2.2,6.5)*i;this.fire.emit({pos:ni.set(t.x,t.y+.03,t.z),vel:De.set(Math.cos(r)*a,z(.8,4.2)*i,Math.sin(r)*a),life:z(.14,.3),size0:z(.06,.12)*i,size1:.02,color0:e,color1:"#ff7a2a",alpha0:1,alpha1:0,gravity:-14,drag:.8,bounce:.25,sizePow:.5})}de()<.75&&this.smoke.emit({pos:ni.set(t.x,Math.max(.12,t.y),t.z),vel:De.set(z(-.4,.4),z(.4,1.2),z(-.4,.4)),life:z(.35,.6),size0:.16,size1:z(.55,.9),color0:"#c9bfb2",color1:"#8a8078",alpha0:.3,alpha1:0,gravity:.15,drag:2,sizePow:.65})}grenadeTrail(t){this.smoke.emit({pos:ni.set(t.x+z(-.04,.04),t.y+z(-.04,.04),t.z+z(-.04,.04)),vel:De.set(z(-.3,.3),z(-.05,.45),z(-.3,.3)),life:z(.35,.6),size0:z(.16,.24),size1:z(.55,.85),color0:"#ddd2c2",color1:"#6f655e",alpha0:.26,alpha1:0,gravity:.3,drag:1.6,floorClamp:.1,sizePow:.65}),this.fire.emit({pos:ni.set(t.x,t.y,t.z),vel:De.set(z(-.2,.2),z(0,.3),z(-.2,.2)),life:z(.1,.2),size0:.24,size1:.04,color0:"#ffc66e",color1:"#ff5a12",alpha0:.65,alpha1:0,drag:2,sizePow:.5})}enemyTrail(t,e="#ff9a3a"){this.fire.emit({pos:ni.set(t.x+z(-.05,.05),t.y+z(-.05,.05),t.z+z(-.05,.05)),vel:De.set(z(-.25,.25),z(-.1,.35),z(-.25,.25)),life:z(.2,.36),size0:z(.34,.5),size1:.06,color0:"#ffe0a6",color1:e,alpha0:.72,alpha1:0,drag:1.8,sizePow:.55}),de()<.45&&this.smoke.emit({pos:ni.set(t.x,t.y,t.z),vel:De.set(z(-.2,.2),z(.1,.5),z(-.2,.2)),life:z(.4,.7),size0:.2,size1:.8,color0:"#6f655f",color1:"#9a9088",alpha0:.22,alpha1:0,gravity:.3,drag:1.7,sizePow:.65})}rocketTrail(t,e){this.smoke.emit({pos:ni.set(t.x+z(-.07,.07),t.y+z(-.07,.07),t.z+z(-.07,.07)),vel:De.set(-e.x*.035+z(-.45,.45),-e.y*.02+z(-.15,.55),-e.z*.035+z(-.45,.45)),life:z(.55,.95),size0:z(.26,.38),size1:z(1,1.45),color0:"#e3d7c6",color1:"#73675f",alpha0:.32,alpha1:0,gravity:.35,drag:1.3,floorClamp:.12,sizePow:.68}),this.fire.emit({pos:ni.set(t.x,t.y,t.z),vel:De.set(-e.x*.06+z(-.3,.3),-e.y*.06+z(-.1,.3),-e.z*.06+z(-.3,.3)),life:z(.14,.28),size0:z(.34,.48),size1:.05,color0:"#fff3c4",color1:"#ff5a12",alpha0:.9,alpha1:0,drag:2.4,sizePow:.5})}muzzle(t,e){for(let i=0;i<7;i++)this.fire.emit({pos:ni.set(t.x,t.y,t.z),vel:De.set(e.x*z(4,11)+z(-1.2,1.2),e.y*z(4,11)+z(-.9,1.4),e.z*z(4,11)+z(-1.2,1.2)),life:z(.12,.26),size0:z(.16,.3),size1:.04,color0:"#fff5cf",color1:"#ff6b1f",alpha0:1,alpha1:0,drag:2.2,sizePow:.5});for(let i=0;i<5;i++)this.smoke.emit({pos:ni.set(t.x+e.x*.2,t.y+e.y*.2,t.z+e.z*.2),vel:De.set(e.x*z(1.2,3.2)+z(-.4,.4),e.y*z(1,2.4)+z(0,.7),e.z*z(1.2,3.2)+z(-.4,.4)),life:z(.45,.85),size0:z(.25,.4),size1:z(1,1.65),color0:"#cdbfae",color1:"#70655e",alpha0:.26,alpha1:0,drag:2.2,gravity:.4,floorClamp:.1})}collapseImpact(t,e){this.debris.collapseImpact(t,e);for(let i=0;i<4;i++){let n=de()*Math.PI*2,r=z(.7,2.4);this.smoke.emit({pos:ni.set(t.x+z(-.3,.3),Math.max(.15,t.y*.5),t.z+z(-.3,.3)),vel:De.set(Math.cos(n)*r,z(.3,1.2),Math.sin(n)*r),life:z(.65,1.25),size0:z(.45,.8),size1:z(2.1,3.2),color0:"#9a897b",color1:"#6a5e57",alpha0:.34,alpha1:0,gravity:.2,drag:2,floorClamp:.12})}}update(t,e,i){this.setViewport(e,i),this.smoke.update(t),this.fire.update(t),this.debris.update(t);for(let n of this.rings){if(!n.active)continue;n.age+=t;let r=(n.age-n.delay)/n.life;if(r<0){n.mesh.visible=!1;continue}if(r>=1){n.active=!1,n.mesh.visible=!1;continue}let a=1-Math.pow(1-r,3);n.mesh.visible=!0,n.mesh.scale.setScalar(n.s0+(n.s1-n.s0)*a),n.mat.opacity=n.alpha*Math.pow(1-r,1.7)}for(let n of this.flashes){if(!n.active)continue;n.age+=t;let r=n.age/n.life;if(r>=1){n.active=!1,n.sprite.visible=!1;continue}let a=1-Math.pow(1-r,2.4);n.sprite.scale.setScalar(n.s0+(n.s1-n.s0)*a),n.mat.opacity=n.alpha*Math.pow(1-r,1.8)}for(let n of this.tracers){if(!n.active)continue;n.age+=t;let r=n.age/n.life;if(r>=1){n.active=!1,n.mesh.visible=!1,n.mat.opacity=0;continue}n.mat.opacity=.85*(1-r)}for(let n of this.lights){if(!n.active)continue;n.age+=t;let r=n.age/n.life;if(r>=1){n.active=!1,n.light.intensity=0;continue}let a=r<.25?z(.86,1.12):1;n.light.intensity=n.peak*Math.pow(1-r,2.3)*a}}clear(){this.smoke.clear(),this.fire.clear(),this.debris.clear();for(let t of this.rings)t.active=!1,t.mesh.visible=!1;for(let t of this.flashes)t.active=!1,t.sprite.visible=!1;for(let t of this.lights)t.active=!1,t.light.intensity=0;for(let t of this.tracers)t.active=!1,t.mesh.visible=!1,t.mat.opacity=0}};var AM=2.4/2,Gx=23,Vx={taxi:{w:1.94,h:1.54,l:4.5,wheelR:.34,clearance:.16,bodyH:.62,cabinLen:2.22,cabinZ:.2,cabinW:.84,kind:"taxi"},sedan:{w:1.92,h:1.46,l:4.5,wheelR:.34,clearance:.16,bodyH:.58,cabinLen:2.22,cabinZ:.22,cabinW:.84,kind:"sedan"},hatch:{w:1.86,h:1.5,l:3.95,wheelR:.33,clearance:.16,bodyH:.6,cabinLen:2.02,cabinZ:.3,cabinW:.84,kind:"hatch"},sport:{w:1.94,h:1.22,l:4.3,wheelR:.34,clearance:.13,bodyH:.52,cabinLen:1.86,cabinZ:.28,cabinW:.8,kind:"sport"},van:{w:2.08,h:2.05,l:5,wheelR:.38,clearance:.18,bodyH:.68,cabinLen:3.46,cabinZ:.42,cabinW:.87,kind:"van"},pickup:{w:2,h:1.72,l:4.95,wheelR:.37,clearance:.2,bodyH:.68,cabinLen:1.75,cabinZ:-.38,cabinW:.84,kind:"pickup"}},Wx=[{id:"taxi",model:"taxi",color:"#f0b62c",accent:"#1f2126",x:-1.65,z:8.35,yaw:0,deck:!0},{id:"sport",model:"sport",color:"#d63a2c",accent:"#f5efe2",x:1.65,z:6.35,yaw:Math.PI,deck:!0},{id:"van",model:"van",color:"#2e77b0",accent:"#efe9dc",x:21.6,z:8.15,yaw:Math.PI,deck:!0},{id:"compact",model:"hatch",color:"#ece5d6",accent:"#2e77b0",x:-21.6,z:7.3,yaw:0,deck:!0},{id:"pickup2",model:"pickup",color:"#cfd8df",accent:"#e07a2c",x:-45.6,z:7.8,yaw:0,deck:!0},{id:"hatch4",model:"hatch",color:"#e8b93a",accent:"#23262b",x:45.6,z:6.5,yaw:Math.PI,deck:!0},{id:"pickup",model:"pickup",color:"#e9e4d8",accent:"#c8532b",x:15.2,z:31.2,yaw:0,deck:!1},{id:"sedan",model:"sedan",color:"#3f8d67",accent:"#f0eadf",x:-17.6,z:28,yaw:.3,deck:!1},{id:"hatch2",model:"hatch",color:"#e17a2f",accent:"#1f2125",x:-7.6,z:35.6,yaw:-.2,deck:!1},{id:"sedan2",model:"sedan",color:"#b9c2ca",accent:"#2e77b0",x:-37.8,z:31.4,yaw:.08,deck:!1},{id:"van2",model:"van",color:"#d9d5cb",accent:"#c8532b",x:-28,z:45.6,yaw:Math.PI/2,deck:!1},{id:"hatch3",model:"hatch",color:"#3f79b8",accent:"#f0eadf",x:35.5,z:58.5,yaw:.1,deck:!1},{id:"sport2",model:"sport",color:"#2d7fb8",accent:"#f5efe2",x:39,z:44.6,yaw:1.2,deck:!1},{id:"sedan3",model:"sedan",color:"#e8e2d4",accent:"#c8532b",x:-44.2,z:-18.5,yaw:.1,deck:!1}],js=new Oe,ce=new L,Fi=new L,RM=new L,Vn=new L,Fd=new Oe,Od=new L,wn=new L,CM=new L(0,1,0);function Xx(s,t,e){let i=t.length();i<1e-6||(Od.copy(t).divideScalar(i),Fd.setFromAxisAngle(Od,i*e),s.premultiply(Fd).normalize())}var xl=class{constructor(t){this.world=t,this.scene=t.scene,this.fx=t.fx,this.audio=t.audio,this.group=new qt,this.group.name="cars",this.scene.add(this.group),this.list=[],this.rand=ke(9917),this.unitBox=new Jt(1,1,1),this.unitWheel=new ae(1,1,1,16),this.unitWheel.rotateZ(Math.PI/2),this.mats={trim:new nt({color:2303531,roughness:.78,metalness:.25}),tire:new nt({color:1381912,roughness:.93,metalness:.02}),glass:new nt({color:2640480,roughness:.14,metalness:.5}),chrome:new nt({color:13094610,roughness:.28,metalness:.72}),light:new nt({color:16775396,roughness:.3,emissive:16773576,emissiveIntensity:.6}),tail:new nt({color:12066069,roughness:.35,emissive:9309960,emissiveIntensity:.55})},this.paintCache=new Map}_paint(t){let e=this.paintCache.get(t);return e||(e=new nt({color:t,roughness:.34,metalness:.22}),this.paintCache.set(t,e)),e}reset(){this.group.clear(),this.list.length=0,this._nextIndex=0}spawnChunk(t,e){Wx.forEach(i=>{let n={...i,id:`${t}:${i.id}`,z:i.z+e,chunk:t};this._createCar(n,this._nextIndex++)})}removeChunk(t){for(let e=this.list.length-1;e>=0;e--){let i=this.list[e];i.spec.chunk===t&&(this.group.remove(i.group),this.list.splice(e,1))}}_createCar(t,e){let i=Vx[t.model],n=t.deck?Ti:this.world.groundHeightAt(t.x,t.z),r=new L(t.x,n+i.h/2,t.z),a=new Oe().setFromAxisAngle(new L(0,1,0),t.yaw),o=this._buildVisual(i,t.color,t.accent);o.position.copy(r),o.quaternion.copy(a),this.group.add(o);let l=[t.color,t.accent,"#23262b","#7ea9bd","#17181b","#c5ccd0"],c={id:t.id,index:e,chunk:t.chunk??0,spec:{...t,model:{...i},palette:l},group:o,model:i,pos:r,quat:a,vel:new L,angVel:new L,half:new L(i.w/2,i.h/2,i.l/2),invI:12/(i.w*i.w+i.h*i.h+i.l*i.l),hp:Ki.hp,maxHp:Ki.hp,alive:!0,armed:!1,fuse:0,fuseTotal:0,dynamic:!1,resting:!0,sleepTimer:0,armedAt:0,phase:this.rand()*Math.PI*2,smokeAcc:0,impactCooldown:0,splashed:!1,exploded:!1};this.list.push(c)}_buildVisual(t,e,i){let{w:n,h:r,l:a,wheelR:o,clearance:l,bodyH:c,cabinLen:h,cabinZ:u,cabinW:d,kind:f}=t,p=new qt,y=this._paint(e),m=this._paint(i),{trim:g,tire:_,glass:w,chrome:v,light:T,tail:S}=this.mats,x=(lt,pt,Gt,K,ht,mt,R,C=0,W=0,At=0)=>{let ct=new ot(this.unitBox,lt);return ct.scale.set(pt,Gt,K),ct.position.set(ht,mt,R),ct.rotation.set(C,W,At),ct.castShadow=!0,p.add(ct),ct},M=-r/2,I=M+l,A=I+c,U=.075,O=Math.max(.25,r/2-U-A-.015),N=A+O/2+.008,k=r/2-U/2;x(y,n,c,a,0,I+c/2,0);let q=Math.max(.5,a/2+(u-h/2));x(m,n*.36,.024,q*.82,0,A+.012,-a/2+q*.46);let $=n*d;x(w,$,O,h,0,N,u),x(y,$+.055,U,h+.08,0,k,u);let X=[u-h/2+.06,u+h/2-.06];for(let lt of[-$*.48,$*.48]){for(let pt of X)x(y,.09,O,.12,lt,N,pt);x(y,.07,O,.085,lt,N,u)}x(g,n*.94,.17,.2,0,I+c*.24,-a/2-.04),x(g,n*.94,.17,.2,0,I+c*.24,a/2+.04),x(g,n*.3,.15,.05,0,I+c*.68,-a/2-.055);for(let lt of[-1,1])x(T,.32,.14,.06,lt*n*.31,I+c*.73,-a/2-.06),x(S,.3,.13,.06,lt*n*.31,I+c*.7,a/2+.06);for(let lt of[-1,1])x(g,.15,.09,.18,lt*($/2+.08),N+.03,u-h/2+.22);for(let lt of[-1,1])x(v,.035,.035,.22,lt*(n/2+.012),A-.07,u-.1),x(v,.035,.035,.22,lt*(n/2+.012),A-.07,u+.55);let et=a*.3,Y=n/2-.1,tt=f==="sport"?.3:.26;for(let lt of[-1,1])for(let pt of[-1,1]){let Gt=lt*Y,K=pt*et,ht=M+o,mt=new ot(this.unitWheel,_);mt.scale.set(tt,o,o),mt.position.set(Gt,ht,K),mt.castShadow=!0,p.add(mt);let R=new ot(this.unitWheel,v);R.scale.set(tt+.02,o*.56,o*.56),R.position.set(Gt,ht,K),p.add(R)}if(f==="taxi")x(g,n+.016,.13,a*.72,0,I+c*.58,.05),x(y,.66,.17,.3,0,r/2+.085,u),x(g,.46,.075,.01,0,r/2+.09,u-.153),x(g,.46,.075,.01,0,r/2+.09,u+.153);else if(f==="sport")x(y,n*.84,.055,.3,0,A+.27,a/2-.24),x(g,.08,.24,.1,-n*.3,A+.14,a/2-.24),x(g,.08,.24,.1,n*.3,A+.14,a/2-.24),x(g,n*.9,.05,.24,0,I+.05,-a/2-.02);else if(f==="pickup"){let lt=a*.4,pt=a/2-lt/2-.12;x(g,n*.8,.05,lt,0,A+.03,pt),x(y,.1,.2,lt,-(n/2-.06),A+.12,pt),x(y,.1,.2,lt,n/2-.06,A+.12,pt),x(y,n*.94,.2,.1,0,A+.12,a/2-.04)}else f==="van"?(x(m,n+.016,.2,a*.62,0,I+c*.62,.12),x(g,.62,.09,.62,0,r/2+.045,-.45)):f==="hatch"&&x(y,$+.06,.05,.16,0,r/2-.03,u+h/2+.03);return p}_isSupported(t){let e=t.pos.y-t.half.y,{w:i,l:n}=t.model,r=[[-i*.3,-n*.3],[i*.3,-n*.3],[-i*.3,n*.3],[i*.3,n*.3]],a=0;for(let[o,l]of r){ce.set(o,0,l).applyQuaternion(t.quat);let c=t.pos.x+ce.x,h=t.pos.z+ce.z,u=this.world.groundHeightAt(c,h);if(Math.abs(e-u)<.2){a++;continue}let d=Math.round(e/2.4)-1;d>=-1&&Math.abs((d+1)*2.4-e)<.12&&this.world.blocks.get(`${Math.round(c/2.4)},${d},${Math.round(h/2.4)}`)&&a++}return a>=2}_makeDynamic(t){t.dynamic||(t.dynamic=!0,t.resting=!1,t.sleepTimer=0,this.world.inCanal(t.pos.x,t.pos.z)&&t.pos.y-t.half.y<wt.water+.3&&(t.splashed=!0))}_arm(t){return t.armed?!1:(t.armed=!0,t.fuse=Ki.fuseMin+this.rand()*(Ki.fuseMax-Ki.fuseMin),t.fuseTotal=t.fuse,!0)}carHit(t,e=.1){for(let i of this.list){if(!i.alive)continue;js.copy(i.quat).invert(),ce.copy(t).sub(i.pos).applyQuaternion(js);let n=Math.max(Math.abs(ce.x)-i.half.x,0),r=Math.max(Math.abs(ce.y)-i.half.y,0),a=Math.max(Math.abs(ce.z)-i.half.z,0);if(n*n+r*r+a*a<=e*e)return i}return null}pushOutOfCars(t,e,i){let n=!1;for(let r of this.list){if(!r.alive)continue;let a=r.pos.y-r.half.y,o=r.pos.y+r.half.y;if(t.y>o-.05||t.y+i<a+.05)continue;js.copy(r.quat).invert(),ce.copy(t).sub(r.pos).applyQuaternion(js);let l=r.half.x,c=r.half.z,h=ce.x,u=ce.z;if(Math.abs(h)<=l&&Math.abs(u)<=c){let d=l-Math.abs(h),f=c-Math.abs(u);d<f?ce.x=(h<0?-1:1)*(l+e+.01):ce.z=(u<0?-1:1)*(c+e+.01)}else{let d=Math.max(-l,Math.min(l,h)),f=Math.max(-c,Math.min(c,u)),p=h-d,y=u-f,m=p*p+y*y;if(m>=e*e)continue;let g=Math.sqrt(m)||1e-4,_=e-g+.005;ce.x=h+p/g*_,ce.z=u+y/g*_}Fi.copy(ce).applyQuaternion(r.quat).add(r.pos),t.x=Fi.x,t.z=Fi.z,n=!0}return n}applyExplosion(t,e,i,n={}){let r={carsHit:0,carsArmed:0,directCarHit:!1,directCarDestroyed:!1};for(let a of this.list){if(!a.alive)continue;js.copy(a.quat).invert(),ce.copy(t).sub(a.pos).applyQuaternion(js);let o=Math.max(Math.abs(ce.x)-a.half.x,0),l=Math.max(Math.abs(ce.y)-a.half.y,0),c=Math.max(Math.abs(ce.z)-a.half.z,0),h=Math.sqrt(o*o+l*l+c*c);if(h>=e)continue;let u=i*Math.pow(1-h/e,1.05),d=n.directCarId===a.id;if(d&&(u+=n.directBonus??0,r.directCarHit=!0),u<1)continue;a.hp-=u,r.carsHit++;let f=Math.max(0,1-h/e),p=(3+6.6*f)*(d?1.2:1);Fi.copy(a.pos).sub(t),Fi.lengthSq()<.02&&Fi.set(0,1,0),Fi.y=Math.abs(Fi.y)+.22,Fi.normalize(),this._makeDynamic(a),a.vel.addScaledVector(Fi,p),a.vel.y+=.8+2.2*f,a.angVel.x+=(this.rand()-.5)*4.6+Fi.z*2.6*f,a.angVel.z+=(this.rand()-.5)*4.6-Fi.x*2.6*f,a.angVel.y+=(this.rand()-.5)*3.4,a.hp<=0&&!a.armed&&(this._arm(a),r.carsArmed++,d&&(r.directCarDestroyed=!0))}return r}applyBulletDamage(t,e,i,n){return t.alive?(t.hp-=e,this.fx.impactSparks(i,"#ffd28a",.9),t.dynamic&&t.vel.addScaledVector(n,.5),t.hp<=0&&!t.armed?(this._arm(t),{hit:!0,killed:!0,armed:!0}):{hit:!0,killed:!1,armed:!1}):{hit:!1,killed:!1,armed:!1}}kill(t){t.alive&&(t.alive=!1,t.armed=!1,t.dynamic=!1,t.group.visible=!1,this.fx.debris.carBurst(t))}update(t,e){for(let i of this.list){if(!i.alive)continue;i.dynamic||this._isSupported(i)||(this._makeDynamic(i),i.vel.set(0,-1.4,0),i.angVel.set((this.rand()-.5)*.8,(this.rand()-.5)*.4,(this.rand()-.5)*.8)),i.dynamic&&this._stepDynamic(i,t,e);let n=i.group;if(n.position.copy(i.pos),n.quaternion.copy(i.quat),i.armed){let r=1-Math.min(1,i.fuse/Math.max(.01,i.fuseTotal)),a=.025+r*.055;n.position.x+=Math.sin(e*93+i.phase)*a,n.position.z+=Math.cos(e*85+i.phase)*a,n.position.y+=Math.sin(e*101+i.phase*1.7)*a*.5;let o=1+Math.sin(e*42+i.phase)*.028;n.scale.set(o,1/o,o),i.smokeAcc+=t,i.smokeAcc>.055&&(i.smokeAcc=0,this.fx.burning(i.pos,i.half,r))}else n.scale.x!==1&&n.scale.set(1,1,1)}}_stepDynamic(t,e,i){let r=e/2;t.impactCooldown=Math.max(0,t.impactCooldown-e);let a=t.half.x,o=t.half.y,l=t.half.z,c=!1,h=0,u=!1,d=null;for(let y=0;y<2;y++){t.vel.y-=Gx*r,t.vel.multiplyScalar(1-.015*r),t.pos.addScaledVector(t.vel,r),Xx(t.quat,t.angVel,r);let m=35.5;if(t.pos.x<-m&&(t.pos.x=-m,t.vel.x=Math.abs(t.vel.x)*.3),t.pos.x>m&&(t.pos.x=m,t.vel.x=-Math.abs(t.vel.x)*.3),t.pos.z<-m&&(t.pos.z=-m,t.vel.z=Math.abs(t.vel.z)*.3),t.pos.z>m&&(t.pos.z=m,t.vel.z=-Math.abs(t.vel.z)*.3),t.vel.lengthSq()>2.2){let T=this.world.sphereHit(t.pos,1.05);if(T){ce.copy(t.pos).sub(T.mesh.position);let S=ce.length()||1;ce.divideScalar(S),t.pos.addScaledVector(ce,.35);let x=t.vel.dot(ce);x<0&&t.vel.addScaledVector(ce,-1.35*x),t.vel.multiplyScalar(.72),t.angVel.x+=(this.rand()-.5)*2.2,t.angVel.z+=(this.rand()-.5)*2.2;let M=Math.abs(x);M>4&&(t.hp-=M*2.1,t.impactCooldown<=0&&(t.impactCooldown=.28,this.fx.collapseImpact(new L(t.pos.x,Math.max(.4,t.pos.y),t.pos.z),"steel"),this.audio.breakBlock(.25)),t.hp<=0&&this._arm(t))}}let g=0,_=0,w=this.world.groundHeightAt(t.pos.x,t.pos.z),v=this.world.inCanal(t.pos.x,t.pos.z);for(let T=-1;T<=1;T+=2)for(let S=-1;S<=1;S+=2)for(let x=-1;x<=1;x+=2){if(wn.set(T*a,S*o,x*l).applyQuaternion(t.quat).add(t.pos),wn.y>=w)continue;_++;let M=w-wn.y;if(M>g&&(g=M),d||(d={x:wn.x,y:w,z:wn.z}),!t.splashed&&v&&wn.y<wt.water-.05&&(t.splashed=!0,u=!0),Vn.set(wn.x-t.pos.x,wn.y-t.pos.y,wn.z-t.pos.z),ce.copy(t.angVel).cross(Vn).add(t.vel),ce.y<0){let I=-ce.y;I>h&&(h=I);let A=I>2.2?.24:.02,U=1+t.invI*(Vn.x*Vn.x+Vn.z*Vn.z),O=-(1+A)*ce.y/U;t.vel.y+=O,t.angVel.x+=-Vn.z*O*t.invI,t.angVel.z+=Vn.x*O*t.invI}}if(_>0){c=!0,t.pos.y+=g*.72;let T=1-Math.min(1,2.6*r);t.vel.x*=T,t.vel.z*=T,t.angVel.x*=1-Math.min(1,2.4*r),t.angVel.z*=1-Math.min(1,2.4*r),t.angVel.y*=1-Math.min(1,3*r),this.world.inCanal(t.pos.x,t.pos.z)&&t.pos.y-o<wt.water+.2&&(t.vel.multiplyScalar(1-Math.min(1,3*r)),t.angVel.multiplyScalar(1-Math.min(1,2.5*r)))}}u&&(this.fx.waterSplash(new L(t.pos.x,wt.water,t.pos.z),1.55),this.audio.hurt()),c&&h>6.6&&t.impactCooldown<=0&&(t.impactCooldown=.3,t.hp-=(h-6)*3.4,d&&(this.fx.collapseImpact(new L(d.x,d.y+.15,d.z),"steel"),this.audio.breakBlock(.3)),t.hp<=0&&this._arm(t));let f=t.vel.length(),p=t.angVel.length();c&&f<.5&&p<.75?(t.sleepTimer+=e,t.sleepTimer>.6&&(t.dynamic=!1,t.resting=!0,t.vel.set(0,0,0),t.angVel.set(0,0,0))):t.sleepTimer=0,t.pos.y<-12&&(t.hp=0,t.armed||this._arm(t))}};var un=(s,t,e)=>`${s},${t},${e}`,Wn=2.4/2,qx=25,En=new L,Xn=new L,yl=new L,Bd=new Oe,zd=new L;function Yx(s,t,e){let i=t.length();i<1e-6||(zd.copy(t).divideScalar(i),Bd.setFromAxisAngle(zd,i*e),s.premultiply(Bd).normalize())}var _l=class{constructor(t,e,i,n){this.scene=t,this.renderer=e,this.fx=i,this.audio=n,this.blocks=new Map,this.barrels=[],this.falling=[],this.totalBlocks=0,this.destroyedTotal=0,this.rand=ke(2025),this.time=0,this._fxBudget=3,this.blockGeo=new Jt(1,1,1),this.blockScale=2.4*1.001,this.fallHalf=2.4/2*.985,this.materials=this._createBlockMaterials(),this.roofMat=new nt({color:5922402,roughness:.96,metalness:.02}),this.roofDarkMat=new nt({color:4277578,roughness:.95,metalness:.04});for(let r of Object.keys(this.materials)){let a=this.materials[r],o=r==="wood"?a.base:this.roofMat,l=r==="wood"?a.cracked:this.roofMat;a.baseFaces=[a.base,a.base,o,a.base,a.base,a.base],a.crackedFaces=[a.cracked,a.cracked,l,a.cracked,a.cracked,a.cracked]}this.dynamicGroup=new qt,this.dynamicGroup.name="dynamic-yard",t.add(this.dynamicGroup),this.fallingGroup=new qt,this.fallingGroup.name="falling-blocks",t.add(this.fallingGroup),this.zMax=jr.maxZ,this.zMin=jr.minZ,this.wallMinZ=jr.wallMinZ,this.wallMaxZ=jr.wallMaxZ,this.chunks=new Map,this._chunkCtx=null,this.target={chunk:$i.chunk,x:$i.localX,z:$i.localZ-$i.chunk*le,radius:$i.radius,reached:!1},this._buildSky(),this._buildLights(),this._buildBarrelTemplates(),this._initStaticAssets(),this.fx.setGroundProvider((r,a)=>this.groundHeightAt(r,a)),this.cars=new xl(this),this.reset()}chunkIndexAtZ(t){return Math.max(0,Math.min(ei-1,Math.floor(-t/le+.5)))}localZ(t,e){return t+e*le}isLoadedAt(t,e){if(Math.abs(t)>ne.wall+2)return!1;let i=Math.floor(-e/le+.5);return this.chunks.has(i)}districtNameAt(t){let e=Math.max(0,Math.min(ei-1,Math.floor(-t/le+.5)));return Ad[e]||"THE CORE"}hitsPerimeter(t,e=.34,i=1.45){return t.y>i?!1:Math.abs(t.x)>=ne.wall-e||t.z>=this.wallMaxZ-e||t.z<=this.wallMinZ+e}outOfBounds(t,e=8,i=78){return Math.abs(t.x)>ne.wall+e||t.z>this.wallMaxZ+e||t.z<this.wallMinZ-e||t.y>i}inCanal(t,e){let i=this.chunkIndexAtZ(e),n=e+i*le;return n>wt.zMin&&n<wt.zMax}groundHeightAt(t,e){let i=Math.floor(-e/le+.5),n=e+i*le;if(n>wt.zMin&&n<wt.zMax)return wt.floor;for(let r=0;r<Sn.length;r++){let a=Sn[r],o=(a.cols[0]-.5)*2.4,l=(a.cols[a.cols.length-1]+.5)*2.4;if(!(t<o||t>=l)){if(n>=wt.zMax&&n<wt.zMax+gi)return(wt.zMax+gi-n)/gi*Ti;if(n<=wt.zMin&&n>wt.zMin-gi)return(n-(wt.zMin-gi))/gi*Ti}}return 0}_createBlockMaterials(){let t=Id(),e=(i,n)=>{let r={roughness:n.roughness,metalness:n.metalness,color:n.color??16777215};return{base:new nt({map:t[i].base,...r}),cracked:new nt({map:t[i].cracked,...r})}};return this.markerYellow=new nt({color:15909424,roughness:.78,metalness:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),this.markerWhite=new nt({color:15328470,roughness:.82,metalness:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),{concrete:e("concrete",{roughness:.93,metalness:.02}),brick:e("brick",{roughness:.9,metalness:0}),wood:e("wood",{roughness:.84,metalness:0}),metal:e("metal",{roughness:.55,metalness:.18,color:16022592}),steel:e("steel",{roughness:.5,metalness:.2,color:6729179}),glass:e("glass",{roughness:.24,metalness:.14})}}_buildSky(){let t=new yi(420,40,24),e=new _i({side:ti,depthWrite:!1,fog:!1,uniforms:{topColor:{value:new Ut("#195bc4")},midColor:{value:new Ut("#5aa6ee")},horizonColor:{value:new Ut("#d9edff")},lowColor:{value:new Ut("#a9c7e0")},sunColor:{value:new Ut("#fff3d2")},sunDir:{value:new L(.42,.56,.38).normalize()},uTime:{value:0}},vertexShader:`
        varying vec3 vWorldDir;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldDir = worldPos.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,fragmentShader:`
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 lowColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * vnoise(p);
            p = p * 2.03 + vec2(17.1, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.23, h));
          col = mix(col, topColor, smoothstep(0.16, 0.78, h));
          col = mix(col, lowColor, smoothstep(0.0, 0.18, -h));

          float sd = max(dot(dir, normalize(sunDir)), 0.0);
          col += sunColor * (pow(sd, 1400.0) * 5.0 + pow(sd, 60.0) * 0.45 + pow(sd, 7.0) * 0.1);

          if (h > 0.005) {
            vec2 uv = dir.xz / (dir.y * 0.95 + 0.38) * 0.82 + vec2(uTime * 0.006, uTime * 0.002);
            float n = fbm(uv * 1.05 + vec2(3.1, 7.7));
            float n2 = fbm(uv * 2.3 + vec2(11.2, 4.3));
            float cloud = smoothstep(0.5, 0.74, n * 0.74 + n2 * 0.26);
            cloud *= smoothstep(0.012, 0.13, h);
            vec3 cloudCol = mix(vec3(0.66, 0.76, 0.9), vec3(1.05, 1.03, 1.0), smoothstep(0.46, 0.8, n));
            col = mix(col, cloudCol, cloud * 0.92);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `}),i=new ot(t,e);i.frustumCulled=!1,i.renderOrder=-10,this.scene.add(i),this.sky=i,this.skyMat=e}_buildLights(){let t=new Dr(13953023,9338731,.95);this.scene.add(t);let e=new Vs(16773332,3.05);e.position.set(38,56,30),e.target.position.set(-1,0,-5),e.castShadow=!0,e.shadow.mapSize.set(2048,2048),e.shadow.camera.near=6,e.shadow.camera.far=150,e.shadow.camera.left=-46,e.shadow.camera.right=46,e.shadow.camera.top=46,e.shadow.camera.bottom=-46,e.shadow.bias=-35e-5,e.shadow.normalBias=.045,e.shadow.radius=1.6,this.scene.add(e),this.scene.add(e.target),this.keyLight=e;let i=new Vs(10338559,.5);i.position.set(-28,20,-26),this.scene.add(i)}updateShadowFocus(t,e){let i=this.keyLight;i&&(i.target.position.set(t,0,e),i.position.set(t+38,56,e+30))}_initStaticAssets(){let t=Math.min(8,this.renderer.capabilities.getMaxAnisotropy()),e=le/2,i=260,n=wt.zMin+e,r=e-wt.zMax,a=(wt.zMin+wt.zMax)/2,o=wt.zMax-wt.zMin,l=(C,W)=>{let At=oh();return At.anisotropy=t,At.repeat.set(C/8,W/8),new nt({map:At,roughness:.95,metalness:.02})},c=l(i,n),h=l(i,r),u=uh();u.anisotropy=t,u.repeat.set(16,2.2),this.waterTex=u;let d=new nt({map:u,color:16777215,roughness:.16,metalness:.15,transparent:!0,opacity:.88,depthWrite:!1});this.waterMat=d;let f=lh();f.anisotropy=t;let p=new nt({map:f,transparent:!0,opacity:.82,roughness:1,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),y=ch();y.anisotropy=t;let m=new nt({map:y,transparent:!0,opacity:.94,roughness:.95,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),g=new nt({map:dh(),roughness:.92,metalness:.03}),_=new nt({color:10462376,roughness:.9,metalness:.03}),w=new nt({color:12039080,roughness:.92,metalness:.02}),v=[_,_,g,_,_,_],T=Math.hypot(gi,Ti),S=Math.atan2(Ti,gi),x=.32,M=Sn.map(C=>{let W=(C.cols[0]-.5)*2.4,At=(C.cols[C.cols.length-1]+.5)*2.4,ct=At-W;return{width:ct,cx:(W+At)/2,geo:new Jt(ct,x,T)}}),I=new nt({color:3883336,roughness:.6,metalness:.45}),A=new nt({color:16774877,roughness:.4,emissive:16772546,emissiveIntensity:.7}),U=new nt({color:13618112,roughness:.92,metalness:.02}),O=new nt({color:8159879,roughness:.85,metalness:.04}),N=new nt({color:15760175,roughness:.7,metalness:.05}),k=new nt({color:12368044,roughness:.92,metalness:.02}),q=new nt({color:8357258,roughness:.85,metalness:.05}),$=new nt({color:4147789,roughness:.96,metalness:0}),X=new nt({color:11184030,roughness:.9,metalness:.02}),et=hh(),Y=et.map(C=>new nt({map:C,roughness:.86,metalness:0})),tt=new Hs({color:11126498,map:et[1]}),lt=new nt({color:6966325,roughness:.92}),pt=[new nt({color:6069322,roughness:.9,flatShading:!0}),new nt({color:7582295,roughness:.9,flatShading:!0}),new nt({color:4884035,roughness:.9,flatShading:!0})],Gt=new nt({color:5462883,roughness:.62,metalness:.35}),K=new nt({color:16037681,roughness:.55,metalness:.2}),ht=new nt({color:4851977,emissive:16726826,emissiveIntensity:1.6}),mt=new es({color:4080972,transparent:!0,opacity:.85}),R=new Ze({color:10407410});this.assets={unitPlane:new Be(1,1),unitBox:this.blockGeo,groundW:i,northDepth:n,southDepth:r,zoneMat:p,stripMat:m,ground:{northGeo:new Be(i,n),northMat:c,northZ:-e+n/2,southGeo:new Be(i,r),southMat:h,southZ:wt.zMax+r/2,bedGeo:new Be(i,o+.6),bedMat:$,waterGeo:new Be(i,o+.2),waterMat:d,canalMid:a,canalWidth:o},quayMat:k,quayTrim:q,bandMat:X,apronMat:new nt({color:7765382,roughness:.96,metalness:.02}),ramps:M,rampMats:v,rampAng:S,rampThick:x,slopeLen:T,abutMat:w,poleMat:I,lampMat:A,wallMat:U,stripeMat:O,orangeMat:N,winMats:Y,hazeMat:tt,trunkMat:lt,leafMats:pt,trunkGeo:new ae(.22,.34,3,7),leafGeo:new zs(1,1),crane:{dark:Gt,accent:K,beacon:ht,line:mt,glass:R},target:{beamMat:new Ze({color:6285823,transparent:!0,opacity:.22,blending:me,depthWrite:!1,side:$e,fog:!1}),ringMat:new Ze({color:8254719,transparent:!0,opacity:.9,blending:me,depthWrite:!1,side:$e,fog:!1}),beamGeo:new ae(.95,.42,48,20,1,!0),ringGeo:(()=>{let C=new Xi($i.radius-.34,$i.radius,56);return C.rotateX(-Math.PI/2),C})(),ring2Geo:(()=>{let C=new Xi($i.radius+.9,$i.radius+1.12,56);return C.rotateX(-Math.PI/2),C})(),decalGeo:new Be(16,16),decalMat:new nt({map:f,color:9433855,transparent:!0,opacity:.62,roughness:1,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2})},materials:new Set(Object.values(this.materials).flatMap(C=>[C.base,C.cracked]))}}_buildChunkStatic(t,e){let i=this.assets,n=i.ground,r=le/2,a=(c,h,u,d,f,p=0,y=0,m=0,g=1,_=1,w=1,v=!1,T=!0)=>{let S=new ot(c,h);return S.position.set(u,d,f),S.rotation.set(p,y,m),S.scale.set(g,_,w),S.castShadow=v,S.receiveShadow=T,e.add(S),S},o=(c,h,u,d,f,p=1,y=1)=>a(c,h,u,d,f,-Math.PI/2,0,0,p,y,1,!1,!0);o(n.northGeo,n.northMat,0,0,n.northZ),o(n.southGeo,n.southMat,0,0,n.southZ),o(n.bedGeo,n.bedMat,0,wt.floor-.03,n.canalMid);let l=o(n.waterGeo,n.waterMat,0,wt.water,n.canalMid);l.renderOrder=1;for(let c of[-1,1]){let h=c<0?wt.zMin+.16:wt.zMax-.16;a(i.unitBox,i.quayMat,0,-.65,h,0,0,0,260,1.55,.32,!1,!0),a(i.unitBox,i.quayTrim,0,.12,h,0,0,0,260,.08,.4,!1,!0);let u=c<0?wt.zMin-.95:wt.zMax+.95;o(i.unitPlane,i.bandMat,0,.014,u,260,1.7)}t===0&&(o(i.unitPlane,i.zoneMat,0,.018,-8.8,21.5,21.5).renderOrder=2,o(i.unitPlane,i.stripMat,0,.02,60.4,7.6,1.42).renderOrder=3,o(i.unitPlane,i.apronMat,0,-.02,r+32,260,64)),t===ei-1&&o(i.unitPlane,i.apronMat,0,-.02,-r-32,260,64);for(let c=0;c<Sn.length;c++){let h=Sn[c],u=i.ramps[c],d=i.rampAng,f=i.rampThick,p=a(u.geo,i.rampMats,u.cx,Ti/2-f/2*Math.cos(d),wt.zMax+gi/2-f/2*Math.sin(d),d,0,0,1,1,1,!0,!0),y=a(u.geo,i.rampMats,u.cx,Ti/2-f/2*Math.cos(d),wt.zMin-gi/2+f/2*Math.sin(d),-d,0,0,1,1,1,!0,!0);p.receiveShadow=!0,y.receiveShadow=!0;for(let _ of[-1,1]){let w=_>0?wt.zMax+.42:wt.zMin-.42;a(i.unitBox,i.abutMat,u.cx,.98,w,0,0,0,u.width-.15,2,.84,!0,!0)}let m=(h.cols[0]-.5)*2.4,g=(h.cols[h.cols.length-1]+.5)*2.4;for(let _ of[-1,1]){let w=_<0?m-.38:g+.38;for(let v of[wt.zMax+1.35,wt.zMin-1.35]){a(i.unitBox,i.poleMat,w,2.35,v,0,0,0,.13,4.7,.13,!0,!1);let T=_<0?1:-1;a(i.unitBox,i.poleMat,w+T*.42,4.62,v,0,0,0,.95,.1,.1,!1,!1),a(i.unitBox,i.lampMat,w+T*.82,4.56,v,0,0,0,.46,.14,.26,!1,!1)}}}for(let c of[-1,1]){a(i.unitBox,i.wallMat,c*ne.wall,1.25,0,0,0,0,.55,2.5,le+.1,!0,!0),a(i.unitBox,i.stripeMat,c*ne.wall,2.55,0,0,0,0,.65,.12,le+.1,!0,!1);for(let h=-r+8;h<=r-8;h+=13)a(i.unitBox,i.orangeMat,c*(ne.wall-(c>0?.3:-.3)),1.55,h,0,0,0,.05,.25,1.6,!1,!1)}t===0&&(a(i.unitBox,i.wallMat,0,1.25,r-.6,0,0,0,le+.1,2.5,.55,!0,!0),a(i.unitBox,i.stripeMat,0,2.55,r-.6,0,0,0,le+.1,.12,.65,!0,!1)),t===ei-1&&(a(i.unitBox,i.wallMat,0,1.25,-r+.6,0,0,0,le+.1,2.5,.55,!0,!0),a(i.unitBox,i.stripeMat,0,2.55,-r+.6,0,0,0,le+.1,.12,.65,!0,!1)),this._buildChunkBackdrop(e,t),t%2===0&&this._buildChunkCrane(e,t),this._buildChunkTrees(e,t),t===ei-1&&this._buildTargetBeacon(e)}_buildChunkBackdrop(t,e){let i=this.assets,n=ke(55119+e*977),r=i.unitBox,a=(c,h,u,d,f,p,y)=>{let m=new ot(r,p);m.position.set(c,f/2-.1,h),m.scale.set(u,f,d),m.rotation.y=y,t.add(m)},o=le/2;for(let c of[-1,1]){let h=-o+4+n()*6;for(;h<o-4;){let u=10+n()*9,d=9+n()*9,f=c*(ne.wall+12+u*.5+n()*16),p=15+n()*24;(Math.round((h+o)/16)+e)%4===0&&(p*=1.35),a(f,h,u,d,p,i.winMats[n()*i.winMats.length|0],(n()-.5)*.2),h+=d+4+n()*8}for(h=-o+n()*10;h<o;){let u=16+n()*14,d=15+n()*14,f=c*(ne.wall+46+u*.5+n()*24),p=28+n()*38;a(f,h,u,d,p,i.winMats[n()*i.winMats.length|0],(n()-.5)*.4),h+=d+8+n()*12}for(let u=0;u<5;u++){let d=26+n()*22,f=26+n()*22,p=c*(ne.wall+104+d*.5+n()*40),y=-o+n()*le,m=44+n()*52;a(p,y,d,f,m,i.hazeMat,(n()-.5)*.6)}}let l=e===ei-1;if(e===0||l){let c=l?-1:1,h=-78;for(;h<=78;){let u=14+n()*12,d=14+n()*10,f=c*(o+26+n()*18),p=20+n()*34+(l?8:0);a(h+n()*4,f,u,d,p,i.winMats[n()*i.winMats.length|0],(n()-.5)*.3),h+=u+5+n()*6}for(let u=0;u<4;u++){let d=30+n()*14,f=46+n()*32;a(-65+u*42+n()*10,c*(o+62+n()*20),d,d,f,i.hazeMat,(n()-.5)*.4)}}}_buildChunkCrane(t,e){let i=this.assets.crane,n=ke(881+e*313),r=e%4===0?-1:e%4===2?1:-1,a=r*(ne.wall+19+n()*6),o=-20+n()*55-25,l=34+n()*8,c=27+n()*7,h=r<0?.5:-.5,u=new qt;u.position.set(a,0,o),u.rotation.y=h;let d=(_,w,v,T,S,x,M)=>{let I=new ot(f,_);I.scale.set(w,v,T),I.position.set(S,x,M),u.add(I)},f=this.assets.unitBox;d(i.dark,1.15,l,1.15,0,l/2,0);for(let _=3;_<l;_+=4.2)d(i.dark,1.55,.16,1.55,0,_,0);d(i.dark,c,.72,.78,c/2-2,l+.25,0),d(i.dark,7.5,.6,.68,-4.25,l+.2,0),d(i.dark,2.6,2.1,1.7,-6.4,l-.7,0),d(i.accent,2.1,2.3,2.2,.9,l-1.65,1.5),d(i.glass,1.4,.85,.06,.9,l-1.2,2.63),d(i.dark,.42,5.2,.42,0,l+2.8,0);let p=c*.6;d(i.accent,1.25,.85,1.1,p,l-.35,0);let y=(_,w)=>{let v=new Ie().setFromPoints([_,w]);u.add(new Os(v,i.line))},m=new L(0,l+5.3,0);y(m,new L(c-2.2,l+.7,0)),y(m,new L(c*.55-2,l+.7,0)),y(m,new L(-7.6,l+.5,0)),y(new L(p,l-.7,0),new L(p,l*.43,0)),d(i.dark,.8,1.05,.8,p,l*.43-.5,0);let g=new ot(new yi(.34,12,10),i.beacon);g.position.set(0,l+5.55,0),u.add(g),t.add(u)}_buildChunkTrees(t,e){let i=this.assets,n=ke(31337+e*401),r=(o,l,c=1)=>{let h=new qt;h.position.set(o,0,l);let u=new ot(i.trunkGeo,i.trunkMat);u.position.y=1.5,u.castShadow=!0,h.add(u);let d=i.leafMats[n()*i.leafMats.length|0],f=[[0,4.3,0,2.3],[1,3.5,.5,1.55],[-.9,3.6,-.55,1.5]];for(let[p,y,m,g]of f){let _=new ot(i.leafGeo,d);_.position.set(p*c,y*c,m*c),_.scale.set(g*c,g*c*.9,g*c),_.rotation.set(n()*3,n()*3,n()*3),_.castShadow=!0,h.add(_)}t.add(h)},a=le/2;for(let o of[-1,1])for(let l=-a+10;l<=a-10;l+=17+n()*8)l>-2&&l<17||r(o*(ne.wall+4.6+n()*5.5),l,.9+n()*.5);r(37.2,63.6,1.25),r(-37.2,64,1.15),r(61,-28,1.1),r(-61,-30,1.1)}_buildTargetBeacon(t){let e=this.assets.target,i=$i.localZ,n=new ot(e.decalGeo,e.decalMat);n.rotation.x=-Math.PI/2,n.position.set(0,.03,i),n.renderOrder=2,t.add(n);let r=new ot(e.beamGeo,e.beamMat);r.position.set(0,24,i),r.renderOrder=3,t.add(r);let a=new ot(e.ringGeo,e.ringMat);a.position.set(0,.06,i),t.add(a);let o=new ot(e.ring2Geo,e.ringMat);o.position.set(0,.07,i),t.add(o),this.targetBeacon={group:t,beam:r,ring:a,ring2:o,chunk:ei-1}}_buildTargetFortress(t){let e="EXTRACTION",i={capacity:34};for(let n=-4;n<=4;n++)for(let r=0;r<=2;r++)t(n,r,-27,r===2?"steel":"concrete",e,i);for(let n of[-4,4])for(let r=-26;r<=-21;r++)for(let a=0;a<=2;a++)t(n,a,r,a===2?"metal":"concrete",e,i);for(let n of[-3,-2,2,3])for(let r=0;r<=2;r++)t(n,r,-21,r===2?"steel":"concrete",e,i);for(let n of[-1,0,1])t(n,0,-21,"wood",e),t(n,1,-21,"wood",e),t(n,2,-21,"metal",e,i);t(0,3,-21,"concrete",e,i);for(let n of[-2,2])t(n,0,-20,"wood","CRATE STACKS");t(-2,1,-20,"wood","CRATE STACKS"),t(-3,0,-23,"wood","CRATE STACKS"),t(-3,1,-23,"wood","CRATE STACKS"),t(3,0,-23,"wood","CRATE STACKS"),t(3,1,-23,"wood","CRATE STACKS"),t(-3,0,-25,"metal",e,i),t(3,0,-25,"metal",e,i)}_groundMaterial(t,e,i=8){let n=oh();return n.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy()),n.repeat.set(t/i,e/i),new nt({map:n,roughness:.95,metalness:.02})}_buildGround(){let i=new nt({roughness:.95,metalness:.02}),n=wt.zMin- -920/2,r=new ot(new Be(920,n),this._groundMaterial(920,n));r.rotation.x=-Math.PI/2,r.position.set(0,0,-920/2+n/2),r.receiveShadow=!0,this.scene.add(r);let a=920/2-wt.zMax,o=new ot(new Be(920,a),this._groundMaterial(920,a));o.rotation.x=-Math.PI/2,o.position.set(0,0,wt.zMax+a/2),o.receiveShadow=!0,this.scene.add(o);let l=(wt.zMin+wt.zMax)/2,c=wt.zMax-wt.zMin,h=new nt({color:4147789,roughness:.96,metalness:0}),u=new ot(new Be(920,c+.6),h);u.rotation.x=-Math.PI/2,u.position.set(0,wt.floor-.03,l),u.receiveShadow=!0,this.scene.add(u);let d=uh();d.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy()),d.repeat.set(54,2.2),this.waterTex=d;let f=new nt({map:d,color:16777215,roughness:.16,metalness:.15,transparent:!0,opacity:.88,depthWrite:!1}),p=new ot(new Be(920,c+.2),f);p.rotation.x=-Math.PI/2,p.position.set(0,wt.water,l),p.receiveShadow=!0,p.renderOrder=1,this.scene.add(p);let y=new nt({color:12368044,roughness:.92,metalness:.02}),m=new nt({color:8357258,roughness:.85,metalness:.05});for(let x of[-1,1]){let M=x<0?wt.zMin+.16:wt.zMax-.16,I=new ot(new Jt(920,1.55,.32),y);I.position.set(0,-.65,M),I.receiveShadow=!0,I.castShadow=!1,this.scene.add(I);let A=new ot(new Jt(920,.08,.4),m);A.position.set(0,.12,M),A.receiveShadow=!0,this.scene.add(A);let U=x<0?wt.zMin-.95:wt.zMax+.95,O=new nt({color:11184030,roughness:.9,metalness:.02}),N=new ot(new Be(920,1.7),O);N.rotation.x=-Math.PI/2,N.position.set(0,.014,U),N.receiveShadow=!0,this.scene.add(N)}let g=lh();g.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());let _=new nt({map:g,transparent:!0,opacity:.82,roughness:1,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),w=new ot(new Be(21.5,21.5),_);w.rotation.x=-Math.PI/2,w.position.set(0,.018,-8.8),w.receiveShadow=!0,w.renderOrder=2,this.scene.add(w);let v=ch();v.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());let T=new nt({map:v,transparent:!0,opacity:.94,roughness:.95,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3}),S=new ot(new Be(7.6,1.42),T);S.rotation.x=-Math.PI/2,S.position.set(0,.02,60.4),S.receiveShadow=!0,S.renderOrder=3,this.scene.add(S),this._groundMat=i}_buildRamps(){let t=Math.hypot(gi,Ti),e=Math.atan2(Ti,gi),i=.32,n=new nt({map:dh(),roughness:.92,metalness:.03}),r=new nt({color:10462376,roughness:.9,metalness:.03}),a=new nt({color:12039080,roughness:.92,metalness:.02});this.rampMats={topMat:n,sideMat:r,abutMat:a};for(let o of Sn){let l=(o.cols[0]-.5)*2.4,c=(o.cols[o.cols.length-1]+.5)*2.4,h=c-l,u=(l+c)/2,d=new Jt(h,i,t),f=[r,r,n,r,r,r],p=new ot(d,f);p.position.set(u,Ti/2-i/2*Math.cos(e),wt.zMax+gi/2-i/2*Math.sin(e)),p.rotation.x=e,p.castShadow=!0,p.receiveShadow=!0,this.scene.add(p);let y=new ot(d,f);y.position.set(u,Ti/2-i/2*Math.cos(e),wt.zMin-gi/2+i/2*Math.sin(e)),y.rotation.x=-e,y.castShadow=!0,y.receiveShadow=!0,this.scene.add(y);for(let m of[-1,1]){let g=m>0?wt.zMax+.42:wt.zMin-.42,_=new ot(new Jt(h-.15,2,.84),a);_.position.set(u,.98,g),_.castShadow=!0,_.receiveShadow=!0,this.scene.add(_)}}}_buildStreetLamps(){let t=new nt({color:3883336,roughness:.6,metalness:.45}),e=new nt({color:16774877,roughness:.4,emissive:16772546,emissiveIntensity:.7}),i=new Jt(.13,4.7,.13),n=new Jt(.95,.1,.1),r=new Jt(.46,.14,.26);for(let a of Sn){let o=(a.cols[0]-.5)*2.4,l=(a.cols[a.cols.length-1]+.5)*2.4;for(let c of[-1,1]){let h=c<0?o-.38:l+.38;for(let u of[wt.zMax+1.35,wt.zMin-1.35]){let d=new qt;d.position.set(h,0,u);let f=new ot(i,t);f.position.y=2.35,f.castShadow=!0,d.add(f);let p=c<0?1:-1,y=new ot(n,t);y.position.set(p*.42,4.62,0),d.add(y);let m=new ot(r,e);m.position.set(p*.82,4.56,0),d.add(m),this.scene.add(d)}}}}_buildPerimeter(){let t=ne.wall,e=t*2,i=new nt({color:13618112,roughness:.92,metalness:.02}),n=new nt({color:8159879,roughness:.85,metalness:.04}),r=new nt({color:15760175,roughness:.7,metalness:.05}),a=new Jt(e,1.18,.55),o=new Jt(.55,1.18,e),l=new Jt(e,.1,.65),c=new Jt(.65,.1,e),h=new Jt(1.5,.2,.05),u=new Jt(.05,.2,1.5),d=[[0,t,!0],[0,-t,!0],[t,0,!1],[-t,0,!1]];for(let[f,p,y]of d){let m=new ot(y?a:o,i);m.position.set(f,.59,p),m.castShadow=!0,m.receiveShadow=!0,this.scene.add(m);let g=new ot(y?l:c,n);if(g.position.set(f,1.23,p),g.castShadow=!0,this.scene.add(g),y){let _=p>0?t-.3:-t+.3;for(let w=-t+6;w<=t-6;w+=12){let v=new ot(h,r);v.position.set(w,.86,_),this.scene.add(v)}}else{let _=f>0?t-.3:-t+.3;for(let w=-t+6;w<=t-6;w+=12){let v=new ot(u,r);v.position.set(_,.86,w),this.scene.add(v)}}}}_buildBackdrop(){let t=ke(55119),e=hh(),i=e.map(h=>new nt({map:h,roughness:.86,metalness:0})),n=new Jt(1,1,1),r=(h,u,d,f,p,y,m)=>{let g=new ot(n,y);g.position.set(h,p/2-.1,u),g.scale.set(d,p,f),g.rotation.y=m,this.scene.add(g)},a=72,o=0,l=0;for(;o<a&&l<700;){l++;let h=o/a*Math.PI*2+(t()-.5)*.09+l*.004,u=102+t()*58,d=Math.cos(h)*u,f=Math.sin(h)*u;if(Math.abs(f-7.2)<24||Math.hypot(d,f)<98)continue;let p=11+t()*10,y=11+t()*10,m=14+t()*20+(u-98)*.16;f<-25&&(m+=14),o%5===0&&(m*=1.45),r(d,f,p,y,m,i[t()*i.length|0],-h+Math.PI/2+(t()-.5)*.35),o++}let c=new Hs({color:11126498,map:e[1]});for(let h=0;h<40;h++){let u=h/40*Math.PI*2+t()*.14,d=185+t()*55,f=Math.cos(u)*d,p=Math.sin(u)*d;if(Math.abs(p-7.2)<30)continue;let y=20+t()*22,m=34+t()*48+(p<-40?22:0);r(f,p,y,y*(.7+t()*.5),m,c,t()*Math.PI)}}_buildCranes(){let t=new nt({color:5462883,roughness:.62,metalness:.35}),e=new nt({color:16037681,roughness:.55,metalness:.2}),i=new es({color:4080972,transparent:!0,opacity:.85}),n=new nt({color:4851977,emissive:16726826,emissiveIntensity:1.6}),r=new Jt(1,1,1),a=(c,h,u,d,f,p,y,m)=>{let g=new ot(r,h);return g.scale.set(u,d,f),g.position.set(p,y,m),c.add(g),g},o=(c,h,u)=>{let d=new Ie().setFromPoints([h,u]);c.add(new Os(d,i))},l=(c,h,u,d,f)=>{let p=new qt;p.position.set(c,0,h),p.rotation.y=u,a(p,t,1.15,f,1.15,0,f/2,0);for(let _=3;_<f;_+=4.2)a(p,t,1.55,.16,1.55,0,_,0);a(p,t,d,.72,.78,d/2-2,f+.25,0),a(p,t,7.5,.6,.68,-4.25,f+.2,0),a(p,t,2.6,2.1,1.7,-6.4,f-.7,0),a(p,e,2.1,2.3,2.2,.9,f-1.65,1.5),a(p,new Ze({color:10407410}),1.4,.85,.06,.9,f-1.2,2.63),a(p,t,.42,5.2,.42,0,f+2.8,0);let y=new L(0,f+5.3,0);o(p,y,new L(d-2.2,f+.7,0)),o(p,y,new L(d*.55-2,f+.7,0)),o(p,y,new L(-7.6,f+.5,0));let m=d*.6;a(p,e,1.25,.85,1.1,m,f-.35,0),o(p,new L(m,f-.7,0),new L(m,f*.43,0)),a(p,t,.8,1.05,.8,m,f*.43-.5,0);let g=new ot(new yi(.34,12,10),n);g.position.set(0,f+5.55,0),p.add(g),this.scene.add(p)};l(-86,-94,.5,36,42),l(90,-80,-.55,32,38),l(74,88,2.35,28,34)}_buildPylons(){let t=new nt({color:4870489,roughness:.6,metalness:.4}),e=new nt({color:16774877,roughness:.4,emissive:16772546,emissiveIntensity:.55}),i=new nt({color:4851977,emissive:16726826,emissiveIntensity:1.4}),n=ne.wall+.5;for(let r of[-1,1])for(let a of[-1,1]){let o=new qt;o.position.set(r*n,0,a*n);let l=new ot(new Jt(.28,8.4,.28),t);l.position.y=4.2,l.castShadow=!0,o.add(l);let c=new ot(new Jt(1.5,.14,.14),t);c.position.set(-r*.55,8.2,-a*.55),c.rotation.y=Math.atan2(-a,-r)+Math.PI/2,o.add(c);let h=new ot(new Jt(.55,.2,.36),e);h.position.set(-r*1.15,8.1,-a*1.15),h.rotation.y=Math.atan2(-a,-r)+Math.PI/2,o.add(h);let u=new ot(new yi(.11,10,8),i);u.position.set(0,8.56,0),o.add(u),this.scene.add(o)}}_buildTrees(){let t=ke(31337),e=new nt({color:6966325,roughness:.92}),i=[new nt({color:6069322,roughness:.9,flatShading:!0}),new nt({color:7582295,roughness:.9,flatShading:!0}),new nt({color:4884035,roughness:.9,flatShading:!0})],n=new ae(.22,.34,3,7),r=new zs(1,1),a=(o,l,c=1)=>{let h=new qt;h.position.set(o,0,l);let u=new ot(n,e);u.position.y=1.5,u.castShadow=!0,h.add(u);let d=i[t()*i.length|0],f=[[0,4.3,0,2.3],[1,3.5,.5,1.55],[-.9,3.6,-.55,1.5]];for(let[p,y,m,g]of f){let _=new ot(r,d);_.position.set(p*c,y*c,m*c),_.scale.set(g*c,g*c*.9,g*c),_.rotation.set(t()*3,t()*3,t()*3),_.castShadow=!0,h.add(_)}this.scene.add(h)};for(let o=0;o<38;o++){let l=o/38*Math.PI*2+(t()-.5)*.1,c=ne.wall+4.6+t()*5.5,h=Math.cos(l)*c,u=Math.sin(l)*c;Math.abs(u-7.2)<13||a(h,u,.95+t()*.5)}a(37.2,63.6,1.25),a(-37.2,64,1.15),a(61,-28,1.1),a(-61,-30,1.1)}_buildBarrelTemplates(){this.barrelGeo={body:new ae(Me.radius,Me.radius,1.06,22),band:new ae(Me.radius+.008,Me.radius+.008,.2,22,1,!0),rib:new ks(Me.radius+.012,.028,8,26),lid:new ae(Me.radius-.03,Me.radius-.03,.06,22),rim:new ks(Me.radius-.02,.035,8,26),beacon:new yi(.085,12,10)},this.barrelMats={body:new nt({color:13840416,roughness:.46,metalness:.2,emissive:2753536,emissiveIntensity:.3}),band:new nt({map:Dd(),roughness:.6,metalness:.08}),metal:new nt({color:3422269,roughness:.44,metalness:.5}),lid:new nt({color:10100244,roughness:.52,metalness:.25}),beacon:new nt({color:4851200,emissive:16726802,emissiveIntensity:1.8})}}_makeBarrel(t,e){let i=this._chunkCtx,n=i?i.baseZ:0,r=e+n,a=this.groundHeightAt(t,r),o=new qt;o.position.set(t,a,r),o.rotation.y=this.rand()*Math.PI*2,o.scale.setScalar(1.14);let l=new ot(this.barrelGeo.body,this.barrelMats.body);l.position.y=.56,l.castShadow=!0,l.receiveShadow=!0,o.add(l);let c=new ot(this.barrelGeo.band,this.barrelMats.band);c.position.y=.62,o.add(c);for(let f of[.14,1.03]){let p=new ot(this.barrelGeo.rib,this.barrelMats.metal);p.rotation.x=Math.PI/2,p.position.y=f,p.castShadow=!0,o.add(p)}let h=new ot(this.barrelGeo.lid,this.barrelMats.lid);h.position.y=1.1,o.add(h);let u=new ot(this.barrelGeo.rim,this.barrelMats.metal);u.rotation.x=Math.PI/2,u.position.y=1.115,o.add(u);let d=new ot(this.barrelGeo.beacon,this.barrelMats.beacon);return d.position.set(.17,1.17,.09),o.add(d),this.dynamicGroup.add(o),{group:o,x:t,z:r,y:a,baseY:a,chunk:i?i.index:0,hp:Me.hp,armed:!1,fuse:0,fuseTotal:0,dead:!1,phase:this.rand()*Math.PI*2}}_add(t,e,i,n,r,a={}){let o=this._chunkCtx;if(!o)return null;let l=i+o.offset,c=un(t,e,l);if(this.blocks.has(c))return null;let h=ta[n],u=this.materials[n],d=new ot(this.blockGeo,u.baseFaces);d.scale.setScalar(this.blockScale),d.position.set(t*2.4,e*2.4+Wn,l*2.4),d.castShadow=n!=="glass",d.receiveShadow=!0,this.dynamicGroup.add(d);let f=a.capacity??h.capacity,p={key:c,c:t,iy:e,iz:l,type:n,site:r,chunk:o.index,hp:h.hp,maxHp:h.hp,damaged:!1,mesh:d,score:h.score,capacity:f,baseCapacity:f,weight:1};return this.blocks.set(c,p),o.blockKeys.add(c),p}_attachRoadDecals(t,e){let i=t.mesh,n=(a,o,l)=>{let c=new Be(a,o);c.rotateX(-Math.PI/2);let h=new ot(c,l);return h.renderOrder=2,i.add(h),h},r=t.c;if(r===e.cols[1])for(let a of[-.24,.24])n(.036,.28,this.markerYellow).position.set(0,.5035,a);else r===e.cols[0]?n(.04,.94,this.markerWhite).position.set(-.44,.5035,0):r===e.cols[2]&&n(.04,.94,this.markerWhite).position.set(.44,.5035,0)}_buildStructures(t=0){let e=(R,C,W,At,ct,Tt)=>this._add(R,C,W,At,ct,Tt),i=t===ei-1;for(let R of Sn){for(let C=2;C<=4;C++)for(let W of R.cols){let At=e(W,0,C,R.deck,R.name,{capacity:4.2});At&&R.road&&this._attachRoadDecals(At,R)}for(let C of R.cols)e(C,-1,3,R.pier,R.name,{capacity:4.2})}let n=Le.tower,r=[-2,-1,0,1],a=[-12,-11,-10,-9];for(let R=0;R<=11;R++)for(let C=0;C<4;C++)for(let W=0;W<4;W++){if(C!==0&&C!==3&&W!==0&&W!==3)continue;let At=r[C],ct=a[W],Tt=(C===0||C===3)&&(W===0||W===3),Rt;R<=1||R===11||R%3===0||Tt?Rt="concrete":Rt="glass",e(At,R,ct,Rt,n)}for(let R of r)for(let C of a)e(R,12,C,"concrete",n);for(let R=13;R<=15;R++)for(let C of[-1,0])for(let W of[-11,-10])e(C,R,W,R===13?"concrete":R===14?"glass":"steel",n);e(0,16,-10,"steel",n),e(0,17,-10,"steel",n);let o=Le.bank,l=[8,9,10],c=[-12,-11,-10];for(let R=0;R<=10;R++)for(let C=0;C<3;C++)for(let W=0;W<3;W++){if(C!==0&&C!==2&&W!==0&&W!==2)continue;let At=l[C],ct=c[W],Tt=(C===0||C===2)&&(W===0||W===2),Rt;R<=1||R===10||R===4||R===8||Tt?Rt="concrete":Rt="glass",e(At,R,ct,Rt,o)}for(let R of l)for(let C of c)e(R,11,C,"concrete",o);for(let R=12;R<=14;R++)e(9,R,-11,R===12?"concrete":"steel",o);let h=Le.hotel,u=[-12,-11,-10,-9],d=[-11,-10,-9];for(let R=0;R<=8;R++)for(let C=0;C<4;C++)for(let W=0;W<3;W++){if(C!==0&&C!==3&&W!==0&&W!==2)continue;let At=u[C],ct=d[W],Tt=(C===0||C===3)&&(W===0||W===2),Rt;R<=1||R===8||Tt?Rt="concrete":Rt="brick",e(At,R,ct,Rt,h)}for(let R of u)for(let C of d)e(R,9,C,"concrete",h);for(let R of[-11,-10])for(let C of[-10,-9])e(R,10,C,"brick",h);e(-11,11,-10,"metal",h),e(-10,11,-10,"metal",h);let f=Le.kiosk;for(let R of[4,5])for(let C of[-6,-5])e(R,0,C,"concrete",f);for(let R of[4,5])for(let C of[-6,-5])e(R,1,C,"brick",f);for(let R of[4,5])for(let C of[-6,-5])e(R,2,C,"concrete",f);if(i)this._buildTargetFortress(e);else{let R=Le.citadel,C=[-2,-1,0,1],W=[-25,-24,-23,-22];for(let At=0;At<=13;At++)for(let ct=0;ct<4;ct++)for(let Tt=0;Tt<4;Tt++){if(ct!==0&&ct!==3&&Tt!==0&&Tt!==3)continue;let Rt=C[ct],jt=W[Tt],He=(ct===0||ct===3)&&(Tt===0||Tt===3),he;At<=2||At===13||At===4||At===8||At===12||He?he="concrete":he="glass",e(Rt,At,jt,he,R)}for(let At of C)for(let ct of W)e(At,14,ct,"concrete",R);for(let At=15;At<=17;At++)for(let ct of[-1,0])for(let Tt of[-24,-23])e(ct,At,Tt,At===15?"concrete":At===16?"glass":"steel",R);e(0,18,-23,"steel",R),e(0,19,-23,"steel",R)}let p=Le.northstar,y=[-22,-21,-20,-19],m=[-24,-23,-22,-21];for(let R=0;R<=9;R++)for(let C=0;C<4;C++)for(let W=0;W<4;W++){if(C!==0&&C!==3&&W!==0&&W!==3)continue;let At=y[C],ct=m[W],Tt=(C===0||C===3)&&(W===0||W===3),Rt;R<=1||R===9||R===4||R===8||Tt?Rt="concrete":Rt="glass",e(At,R,ct,Rt,p)}for(let R of y)for(let C of m)e(R,10,C,"concrete",p);for(let R of[-21,-20])for(let C of[-23,-22])e(R,11,C,"concrete",p);for(let R of[-21,-20])for(let C of[-23,-22])e(R,12,C,"glass",p);e(-21,13,-23,"steel",p),e(-21,14,-23,"steel",p);let g=Le.exchange,_=[19,20,21,22],w=[-24,-23,-22,-21];for(let R=0;R<=8;R++)for(let C=0;C<4;C++)for(let W=0;W<4;W++){if(C!==0&&C!==3&&W!==0&&W!==3)continue;let At=_[C],ct=w[W],Tt=(C===0||C===3)&&(W===0||W===3),Rt;R<=1||R===8||Tt?Rt="concrete":R===2||R===3||R===6||R===7?Rt="glass":Rt="brick",e(At,R,ct,Rt,g)}for(let R of _)for(let C of w)e(R,9,C,"concrete",g);for(let R of[20,21])for(let C of[-23,-22])e(R,10,C,"brick",g);for(let R of[20,21])for(let C of[-23,-22])e(R,11,C,"steel",g);e(20,12,-23,"metal",g);let v=Le.lofts;for(let R=0;R<=5;R++)for(let C=-17;C<=-15;C++)for(let W=-20;W<=-17;W++){if(!(C===-17||C===-15||W===-20||W===-17))continue;let ct=(C===-17||C===-15)&&(W===-20||W===-17),Tt;R<=1||R===5||ct?Tt="concrete":R===3?Tt="glass":Tt="brick",e(C,R,W,Tt,v)}for(let R=-17;R<=-15;R++)for(let C=-20;C<=-17;C++)e(R,6,C,"concrete",v);e(-16,7,-19,"metal",v),e(-16,7,-18,"metal",v);let T=Le.dockhouse;for(let R=0;R<=6;R++)for(let C=14;C<=16;C++)for(let W=-20;W<=-18;W++){if(!(C===14||C===16||W===-20||W===-18))continue;let ct=(C===14||C===16)&&(W===-20||W===-18),Tt;R<=1||R===6||ct?Tt="concrete":Tt="glass",e(C,R,W,Tt,T)}for(let R=14;R<=16;R++)for(let C=-20;C<=-18;C++)e(R,7,C,"concrete",T);e(15,8,-19,"steel",T),e(15,9,-19,"metal",T);let S="CANAL KIOSK";for(let R of[-16,-15])for(let C of[-7,-6])e(R,0,C,"concrete",S);for(let R of[-16,-15])for(let C of[-7,-6])e(R,1,C,"wood",S);for(let R of[-16,-15])for(let C of[-7,-6])e(R,2,C,"concrete",S);let x="HARBOR KIOSK";for(let R of[13,14])for(let C of[-7,-6])e(R,0,C,"concrete",x);for(let R of[13,14])for(let C of[-7,-6])e(R,1,C,"brick",x);for(let R of[13,14])for(let C of[-7,-6])e(R,2,C,"concrete",x);let M=Le.harborHouse,I=[-18,-17,-16,-15],A=[15,16,17,18];for(let R=0;R<=7;R++)for(let C=0;C<4;C++)for(let W=0;W<4;W++){if(C!==0&&C!==3&&W!==0&&W!==3)continue;let At=I[C],ct=A[W],Tt=(C===0||C===3)&&(W===0||W===3),Rt;R<=1||R===7||Tt?Rt="concrete":R===2||R===4||R===6?Rt="glass":Rt="brick",e(At,R,ct,Rt,M)}for(let R of I)for(let C of A)e(R,8,C,"concrete",M);for(let R of[-17,-16])for(let C of[16,17])e(R,9,C,"glass",M);for(let R of[-17,-16])for(let C of[16,17])e(R,10,C,"steel",M);e(-17,11,16,"metal",M);let U=Le.eastgate;for(let R=0;R<=9;R++)for(let C=15;C<=17;C++)for(let W=14;W<=16;W++){if(!(C===15||C===17||W===14||W===16))continue;let ct=(C===15||C===17)&&(W===14||W===16),Tt;R<=1||R===9||R===4||R===7||ct?Tt="concrete":Tt="glass",e(C,R,W,Tt,U)}for(let R=15;R<=17;R++)for(let C=14;C<=16;C++)e(R,10,C,"concrete",U);for(let R=11;R<=13;R++)e(16,R,15,R===11?"concrete":"steel",U);let O=Le.brickyard,N=[-23,-22,-21,-20],k=[16,17,18,19];for(let R=0;R<=6;R++)for(let C=0;C<4;C++)for(let W=0;W<4;W++){if(C!==0&&C!==3&&W!==0&&W!==3)continue;let At=N[C],ct=k[W],Tt=(C===0||C===3)&&(W===0||W===3),Rt;R<=1||R===6||Tt?Rt="concrete":Rt="brick",e(At,R,ct,Rt,O)}for(let R of N)for(let C of k)e(R,7,C,"concrete",O);for(let R of[-22,-21])for(let C of[17,18])e(R,8,C,"brick",O);e(-22,9,17,"metal",O);let q=Le.garage,$=[10,11,12,13],X=[21,22,23];for(let R=0;R<=2;R++)for(let C=0;C<4;C++)for(let W=0;W<3;W++)C!==0&&C!==3&&W!==0&&W!==2||e($[C],R,X[W],R===1?"metal":"concrete",q);for(let R of $)for(let C of X)e(R,3,C,"concrete",q);let et=Le.westDepot,Y=[-13,-12,-11,-10],tt=[21,22,23];for(let R=0;R<=2;R++)for(let C=0;C<4;C++)for(let W=0;W<3;W++)C!==0&&C!==3&&W!==0&&W!==2||e(Y[C],R,tt[W],R===0?"concrete":R===1?"brick":"steel",et);for(let R of Y)for(let C of tt)e(R,3,C,"metal",et);let lt=Le.westMarket;for(let R of[-9,-8,-7])for(let C of[24,25])e(R,0,C,"brick",lt);for(let R of[-9,-8,-7])for(let C of[24,25])e(R,1,C,"wood",lt);for(let R of[-9,-8,-7])for(let C of[24,25])e(R,2,C,"metal",lt);let pt=Le.eastGarage;for(let R of[7,8,9])for(let C of[24,25])e(R,0,C,"concrete",pt);for(let R of[7,8,9])for(let C of[24,25])e(R,1,C,"metal",pt);for(let R of[7,8,9])for(let C of[24,25])e(R,2,C,"concrete",pt);let Gt=Le.office;for(let R of[-5,-4])for(let C of[19,20])e(R,0,C,"concrete",Gt);for(let R of[-5,-4])for(let C of[19,20])e(R,1,C,"brick",Gt);for(let R of[-5,-4])for(let C of[19,20])e(R,2,C,"concrete",Gt);let K=Le.steelworks;for(let R=0;R<=1;R++)for(let C=20;C<=23;C++)for(let W=20;W<=22;W++)(C===20||C===23||W===20||W===22)&&e(C,R,W,R===1?"metal":"steel",K);for(let R=20;R<=23;R++)for(let C=20;C<=22;C++)e(R,2,C,"steel",K);let ht=Le.crates;for(let R of[-8,-7])for(let C of[16,17])e(R,0,C,"wood",ht);for(let R of[-8,-7])e(R,1,16,"wood",ht);for(let R of[4,5])for(let C of[15,16])e(R,0,C,"wood",ht);for(let R of[4,5])e(R,1,15,"wood",ht);for(let R of[-12,-11])for(let C of[25,26])e(R,0,C,"wood",ht);e(-12,1,25,"wood",ht);for(let R of[10,11])for(let C of[25,26])e(R,0,C,"wood",ht);for(let R of[10,11])e(R,1,25,"wood",ht);let mt=Le.barricade;for(let R of[-5,-4,-3])e(R,0,13,"concrete",mt);e(-4,1,13,"concrete",mt);for(let R of[3,4,5])e(R,0,13,"concrete",mt);e(4,1,13,"concrete",mt);for(let R of[-5,-4,-3])e(R,0,23,"concrete",mt);e(-4,1,23,"concrete",mt);for(let R of[3,4,5])e(R,0,24,"concrete",mt);if(e(4,1,24,"concrete",mt),t===1){for(let R of[-1,0,1])e(R,0,18,"concrete","CHECKPOINT",{capacity:30});e(0,1,18,"metal","CHECKPOINT",{capacity:30})}else if(t===2){let R="ROAD HAUL";for(let C of[-1,0,1])e(C,0,17,"wood",R);e(-1,1,17,"wood",R),e(1,1,17,"steel",R)}else if(t===3){for(let R of[-2,-1,0,1,2])e(R,0,19,"concrete","CHECKPOINT",{capacity:30});for(let R of[-1,0,1])e(R,1,19,"steel","CHECKPOINT",{capacity:30})}}_buildBarrels(){let t=this._chunkCtx,e=[[-5.4,23.8],[5.3,22.6],[-11.2,24.2],[11.4,26.4],[-11.4,35],[-21.4,31],[18.4,36.2],[-34.4,31.2],[-23.2,45.6],[20.6,48],[-14.8,51.2],[3.2,52],[-3.1,56.2],[-7.6,-19.1],[5.1,-19.1],[16.2,-21],[-18.9,-19.2],[-41.4,-21.4],[37.6,-20.2],[-41.8,-35.8],[38.8,-38.2],[-7.6,-50],[6.4,-50]];for(let[i,n]of e){let r=this._makeBarrel(i,n);this.barrels.push(r),t&&t.barrels.push(r)}}reset(t=63.2){for(let e of[...this.chunks.keys()])this._unloadChunk(e);this.dynamicGroup.clear(),this.fallingGroup.clear(),this.blocks.clear(),this.barrels.length=0,this.falling.length=0,this.rand=ke(2025),this.time=0,this._fxBudget=3,this._chunkCtx=null,this.destroyedTotal=0,this.totalBlocks=0,this.target.reached=!1,this.targetBeacon=null,this.cars&&this.cars.reset(),this.updateChunks(t)}_loadChunk(t){if(this.chunks.has(t)||t<0||t>=ei)return;let e=-t*le,i=new qt;i.name=`chunk-${t}`,i.position.z=e,this.scene.add(i);let n={index:t,baseZ:e,offset:-t*sh,staticGroup:i,blockKeys:new Set,barrels:[]};this.chunks.set(t,n),this._chunkCtx=n,this._buildChunkStatic(t,i),this._buildStructures(t),this._buildBarrels(),this.totalBlocks+=n.blockKeys.size,this.cars&&this.cars.spawnChunk(t,e),this._chunkCtx=null}_unloadChunk(t){let e=this.chunks.get(t);if(e){for(let i of e.blockKeys){let n=this.blocks.get(i);n&&(this.dynamicGroup.remove(n.mesh),this.blocks.delete(i))}for(let i of e.barrels){this.dynamicGroup.remove(i.group);let n=this.barrels.indexOf(i);n>=0&&this.barrels.splice(n,1)}for(let i=this.falling.length-1;i>=0;i--)this.falling[i].chunk===t&&(this.dynamicGroup.remove(this.falling[i].mesh),this.falling.splice(i,1));this.cars&&this.cars.removeChunk(t),this.targetBeacon&&this.targetBeacon.group===e.staticGroup&&(this.targetBeacon=null),this.scene.remove(e.staticGroup),this.chunks.delete(t)}}updateChunks(t){let e=le*.94,i=Math.round(-t/le),n=new Set;for(let r=Math.max(0,i-1);r<=Math.min(ei-1,i+1);r++){let a=-r*le;Math.abs(t-a)<=e&&n.add(r)}n.add(Math.max(0,Math.min(ei-1,i)));for(let r of n)this.chunks.has(r)||this._loadChunk(r);for(let r of[...this.chunks.keys()])n.has(r)||this._unloadChunk(r);this.loadedChunkRange={minZ:Math.min(...[...n].map(r=>-r*le-le/2)),maxZ:Math.max(...[...n].map(r=>-r*le+le/2))}}get destroyedCount(){return this.destroyedTotal}get progress(){return this.totalBlocks===0?0:Math.min(1,this.destroyedTotal/this.totalBlocks)}sphereHit(t,e=.08){let i=Math.round(t.x/2.4),n=Math.floor(t.y/2.4),r=Math.round(t.z/2.4),a=e*e;for(let o=-1;o<=1;o++)for(let l=-1;l<=1;l++)for(let c=-1;c<=1;c++){let h=this.blocks.get(un(i+o,n+l,r+c));if(!h)continue;let u=t.x-h.mesh.position.x,d=t.y-h.mesh.position.y,f=t.z-h.mesh.position.z,p=Math.max(Math.abs(u)-Wn,0),y=Math.max(Math.abs(d)-Wn,0),m=Math.max(Math.abs(f)-Wn,0);if(p*p+y*y+m*m<=a)return h}return null}carHit(t,e=.1){return this.cars.carHit(t,e)}barrelHit(t,e=.08){let i=Me.radius*1.14+e;for(let n of this.barrels){if(n.dead||t.y>n.y+Me.height+.12||t.y<n.y-.05)continue;let r=t.x-n.x,a=t.z-n.z;if(r*r+a*a<=i*i)return n}return null}pushOutOfBarrels(t,e,i=1.74){let n=!1;for(let r of this.barrels){if(r.dead||t.y>r.y+Me.height-.05||t.y+i<r.y+.05)continue;let a=t.x-r.x,o=t.z-r.z,l=e+Me.radius*1.1,c=a*a+o*o;if(c>=l*l)continue;let h=Math.sqrt(c)||1e-4;t.x=r.x+a/h*l,t.z=r.z+o/h*l,n=!0}return n}blockAtPoint(t){let e=Math.round(t.x/2.4),i=Math.floor(t.y/2.4),n=Math.round(t.z/2.4);return this.blocks.get(un(e,i,n))||null}applyBulletDamage(t,e,i,n){let r=this.blocks.get(t.key);if(!r)return null;let a={destroyed:!1,removedCount:0,destroyedCount:0,collapsed:0,baseScore:0,sites:{}};if(this._damageBlock(r,e)==="destroyed"){this.blocks.delete(r.key),this.dynamicGroup.remove(r.mesh),this.fx.debris.burstBlock(r,n.x,n.z,4,.45);let l=this._enforceIntegrity(i);a.destroyed=!0,a.removedCount=1+l.length,a.destroyedCount=a.removedCount,a.collapsed=l.length,a.baseScore+=r.score,a.sites[r.site]=(a.sites[r.site]||0)+1;for(let c of l)a.baseScore+=c.score,a.sites[c.site]=(a.sites[c.site]||0)+1;l.length>=2?this.audio.collapse(l.length):this.audio.breakBlock(.25),this.destroyedTotal+=a.destroyedCount}else this.fx.impactSparks(i,"#d8d2c6",.7);return a}damageBarrel(t,e){if(!t||t.dead||t.armed)return{hit:!1,armed:!1};if(t.hp-=e,this.fx.impactSparks(new L(t.x,t.y+.7,t.z),"#ffd28a",.8),t.hp<=0){let i=Me.fuseMin+this.rand()*(Me.fuseMax-Me.fuseMin);return{hit:!0,armed:this.armBarrel(t,i)}}return{hit:!0,armed:!1}}_capacityOf(t){let e=Math.max(0,Math.min(1,t.hp/t.maxHp));return t.baseCapacity*(.55+.45*e)}_isGrounded(t){let e=this.groundHeightAt(t.c*2.4,t.iz*2.4);return t.iy*2.4<=e+.03}_evaluateFailures(){let t=this.blocks,e=new Set;if(t.size===0)return e;let i=new Map,n=-1/0,r=1/0;for(let l of t.values()){let c=i.get(l.iy);c||(c=[],i.set(l.iy,c)),c.push(l),l.iy>n&&(n=l.iy),l.iy<r&&(r=l.iy)}let a=new Map,o=new Set;for(let l=n;l>=r;l--){let c=i.get(l);if(c)for(let h of c){if(o.has(h.key))continue;let u=[],d=[h];for(o.add(h.key);d.length>0;){let m=d.pop();u.push(m);let g=[t.get(un(m.c+1,l,m.iz)),t.get(un(m.c-1,l,m.iz)),t.get(un(m.c,l,m.iz+1)),t.get(un(m.c,l,m.iz-1))];for(let _=0;_<4;_++){let w=g[_];w&&!o.has(w.key)&&(o.add(w.key),d.push(w))}}let f=0,p=[];for(let m of u)f+=m.weight+(a.get(m.key)||0),(t.get(un(m.c,l-1,m.iz))||this._isGrounded(m))&&p.push(m);if(p.length===0){for(let m of u)e.add(m.key);continue}let y=f/p.length;for(let m of p){if(y>this._capacityOf(m)+1e-6){e.add(m.key);continue}let g=t.get(un(m.c,l-1,m.iz));g&&a.set(g.key,(a.get(g.key)||0)+y)}}}return e}integrityCheck(){return[...this._evaluateFailures()]}_enforceIntegrity(t){let e=[],i=0;for(;i<90;){let n=this._evaluateFailures();if(n.size===0)break;for(let r of n){let a=this.blocks.get(r);a&&(this.blocks.delete(r),e.push({block:a,iteration:i}))}i++}if(e.length===0)return[];for(let n of e){let r=n.block;this._spawnFallingBody(r,t,n.iteration)}return e.map(n=>n.block)}_spawnFallingBody(t,e,i){let n=t.mesh,r=n.position.x-e.x,a=n.position.z-e.z,o=Math.hypot(r,a)||1;r/=o,a/=o;let l=.25+this.rand()*.85,c=Math.min(.62,i*.05+this.rand()*.035);this.falling.push({mesh:n,block:t,chunk:t.chunk,type:t.type,half:this.fallHalf,invI:1.5/(this.fallHalf*this.fallHalf),pos:n.position.clone(),quat:n.quaternion.clone(),vel:new L(r*l*(.45+this.rand()*.9),-.35-this.rand()*.6,a*l*(.45+this.rand()*.9)),angVel:new L((this.rand()-.5)*2.2,(this.rand()-.5)*1.6,(this.rand()-.5)*2.2),delay:c,age:0,hits:0,restTime:0,splashed:!1,dead:!1})}_damageBlock(t,e){return t.hp-=e,t.hp<=0?"destroyed":(t.hp<t.maxHp*.74&&!t.damaged&&(t.damaged=!0,t.mesh.material=this.materials[t.type].crackedFaces),"damaged")}armBarrel(t,e){return t.dead||t.armed?!1:(t.armed=!0,t.fuse=e,t.fuseTotal=e,!0)}killBarrel(t){t.dead||(t.dead=!0,t.armed=!1,t.group.visible=!1)}applyExplosion(t,e,i,n={}){let r={removedCount:0,destroyedCount:0,collapsed:0,baseScore:0,sites:{},armed:0,directHit:!1,directDestroyed:!1,carsHit:0,carsArmed:0,directCarHit:!1,directCarDestroyed:!1},a=[],o=e*e;for(let d of this.blocks.values()){let f=Math.max(Math.abs(t.x-d.mesh.position.x)-Wn,0),p=Math.max(Math.abs(t.y-d.mesh.position.y)-Wn,0),y=Math.max(Math.abs(t.z-d.mesh.position.z)-Wn,0),m=f*f+p*p+y*y;if(m>=o)continue;let g=Math.sqrt(m),_=i*Math.pow(1-g/e,1.12),w=n.directKey&&d.key===n.directKey;if(w&&(_+=n.directBonus??0,r.directHit=!0),_<1)continue;this._damageBlock(d,_)==="destroyed"&&(a.push(d),w&&(r.directDestroyed=!0))}for(let d of a){this.blocks.delete(d.key),this.dynamicGroup.remove(d.mesh);let f=d.mesh.position.x-t.x,p=d.mesh.position.z-t.z,y=Math.hypot(f,p)||1;f/=y,p/=y;let m=d.type==="wood"||d.type==="brick"?5:4;this.fx.debris.burstBlock(d,f,p,m,1),r.removedCount++,r.destroyedCount++,r.baseScore+=d.score,r.sites[d.site]=(r.sites[d.site]||0)+1}a.length>0&&this.audio.breakBlock(.2+Math.min(.16,a.length*.02));let l=0,c=e*.97;for(let d of this.barrels){if(d.dead||d.armed)continue;let f=t.x-d.x,p=Math.max(0,Math.abs(t.y-(d.y+.64))-.62),y=t.z-d.z;if(f*f+p*p+y*y<=c*c){let m=Me.fuseMin+this.rand()*(Me.fuseMax-Me.fuseMin);this.armBarrel(d,m)&&l++}}r.armed=l;let h=this.cars.applyExplosion(t,e,i,n);r.carsHit=h.carsHit,r.carsArmed=h.carsArmed,r.directCarHit=h.directCarHit,r.directCarDestroyed=h.directCarDestroyed;let u=this._enforceIntegrity(t);if(u.length>0){r.collapsed=u.length,r.removedCount+=u.length,r.destroyedCount+=u.length;for(let d of u)r.baseScore+=d.score,r.sites[d.site]=(r.sites[d.site]||0)+1;u.length>=2&&this.audio.collapse(u.length)}return this.destroyedTotal+=r.destroyedCount,r}_overlapsStatic(t,e){let i=Math.round(t.x/2.4),n=Math.floor(t.y/2.4),r=Math.round(t.z/2.4),a=Wn+e-.06;for(let o=-1;o<=1;o++)for(let l=-1;l<=1;l++)for(let c=-1;c<=1;c++){let h=this.blocks.get(un(i+o,n+l,r+c));if(h&&Math.abs(t.x-h.mesh.position.x)<a&&Math.abs(t.y-h.mesh.position.y)<a&&Math.abs(t.z-h.mesh.position.z)<a)return!0}return!1}_shatterFalling(t,e,i){t.dead=!0,this.dynamicGroup.remove(t.mesh),this._fxBudget>0&&(this._fxBudget--,this.fx.collapseImpact(e,t.type),i>4&&this.audio.breakBlock(.22))}_updateFalling(t){this._fxBudget=3;let e=1;for(let i=this.falling.length-1;i>=0;i--){let n=this.falling[i];if(n.dead){this.falling.splice(i,1);continue}if(n.delay>0){n.delay-=t;continue}n.age+=t;let r=2,a=t/r,o=!1,l=0,c=!1,h=null;for(let u=0;u<r&&!n.dead;u++){if(n.vel.y-=qx*a,n.vel.multiplyScalar(1-.01*a),n.pos.addScaledVector(n.vel,a),Yx(n.quat,n.angVel,a),n.vel.lengthSq()>3&&this._overlapsStatic(n.pos,n.half*.78)){this._shatterFalling(n,n.pos.clone(),6);break}let d=0,f=0,p=n.half,y=this.groundHeightAt(n.pos.x,n.pos.z),m=this.inCanal(n.pos.x,n.pos.z);for(let g=-1;g<=1;g+=2)for(let _=-1;_<=1;_+=2)for(let w=-1;w<=1;w+=2){if(En.set(g*p,_*p,w*p).applyQuaternion(n.quat).add(n.pos),En.y>=y)continue;f++;let v=y-En.y;if(v>d&&(d=v),h||(h=new L(En.x,y+.05,En.z)),m&&!n.splashed&&En.y<wt.water-.04&&(n.splashed=!0,c=!0),Xn.set(En.x-n.pos.x,En.y-n.pos.y,En.z-n.pos.z),yl.copy(n.angVel).cross(Xn).add(n.vel),yl.y<0){let T=-yl.y;T>l&&(l=T);let S=T>2.5?.24:.03,x=1+n.invI*(Xn.x*Xn.x+Xn.z*Xn.z),M=-(1+S)*yl.y/x;n.vel.y+=M,n.angVel.x+=-Xn.z*M*n.invI,n.angVel.z+=Xn.x*M*n.invI}}if(f>0){o=!0,n.pos.y+=d*.78;let g=1-Math.min(1,2*a);n.vel.x*=g,n.vel.z*=g,n.angVel.multiplyScalar(1-Math.min(1,1.4*a)),n.splashed&&(n.vel.multiplyScalar(1-Math.min(1,2.6*a)),n.angVel.multiplyScalar(1-Math.min(1,2.2*a)))}}if(n.dead){this.falling.splice(i,1);continue}if(n.mesh.position.copy(n.pos),n.mesh.quaternion.copy(n.quat),c&&e>0&&(e--,this.fx.waterSplash(new L(n.pos.x,wt.water,n.pos.z),1.05)),l>8.2){let u=h||n.pos.clone();this._shatterFalling(n,u,l)}else if(o){n.hits++,l>3&&(this._fxBudget>0&&n.hits===1&&(this._fxBudget--,this.fx.dustPuff(h||n.pos,.6)),this.audio.breakBlock(.12));let u=n.vel.length(),d=n.angVel.length();u<.75&&d<1.3?(n.restTime+=t,n.restTime>.32&&this._shatterFalling(n,h||new L(n.pos.x,n.pos.y-n.half,n.pos.z),1.5)):n.restTime=0}!n.dead&&(n.pos.y<-10||n.age>7)&&(n.dead=!0,this.dynamicGroup.remove(n.mesh)),n.dead&&this.falling.splice(i,1)}}update(t){if(this.time+=t,this.skyMat&&(this.skyMat.uniforms.uTime.value=this.time),this.waterTex&&(this.waterTex.offset.x=(this.waterTex.offset.x+t*.012)%1,this.waterTex.offset.y=Math.sin(this.time*.25)*.02),this.targetBeacon){let i=this.assets.target;i.beamMat.opacity=.2+Math.sin(this.time*2.6)*.07;let n=1+Math.sin(this.time*1.9)*.035;this.targetBeacon.ring.scale.setScalar(n);let r=this.time*.45%1;this.targetBeacon.ring2.scale.setScalar(.82+r*.3),i.ringMat.opacity=.9-r*.32}this.cars.update(t,this.time),this._updateFalling(t);let e=!1;for(let i of this.barrels)if(!i.dead)if(i.armed){e=!0;let r=.04*(1+(1-Math.min(1,i.fuse/Math.max(.001,i.fuseTotal)))*1.4);i.group.position.x=i.x+Math.sin(this.time*96+i.phase)*r,i.group.position.z=i.z+Math.cos(this.time*88+i.phase)*r,i.group.rotation.z=Math.sin(this.time*74+i.phase)*.06,i.group.rotation.x=Math.cos(this.time*67+i.phase)*.05;let a=1.14*(1+Math.sin(this.time*34+i.phase)*.025);i.group.scale.setScalar(a)}else i.group.position.x=i.x,i.group.position.z=i.z,i.group.rotation.z=0,i.group.rotation.x=0,i.group.scale.setScalar(1.14);this.barrelMats.beacon.emissiveIntensity=e?3+Math.abs(Math.sin(this.time*28))*8:1.6+Math.sin(this.time*2.6)*.3}};var Ee=2.4/2,Pe=.002,kd=(s,t,e)=>s<t?Math.min(s+e,t):s>t?Math.max(s-e,t):s,Ji=Ke.clamp,vl=class{constructor(t,e,i){this.camera=t,this.world=e,this.audio=i,t.rotation.order="YXZ",this.pos=new L,this.vel=new L,this.radius=ve.radius,this.height=ve.height,this.eye=ve.eye,this.yaw=0,this.pitch=0,this.health=ve.maxHealth,this.dead=!1,this.aiming=!1,this.regenDelay=0,this.regenerating=!1,this.grounded=!0,this.sprinting=!1,this.speed2d=0,this.moving=!1,this.jumpLatch=!1,this.bobPhase=0,this.bobAmp=0,this.landOffset=0,this.landVel=0,this.lean=0,this.shake=0,this.time=0,this.wasInWater=!1,this.reset()}reset(){let t=ve.spawn;this.pos.set(t.x,0,t.z),this.vel.set(0,0,0),this.yaw=t.yaw,this.pitch=t.pitch,this.health=ve.maxHealth,this.dead=!1,this.aiming=!1,this.regenDelay=0,this.regenerating=!1,this.grounded=!0,this.sprinting=!1,this.speed2d=0,this.moving=!1,this.jumpLatch=!1,this.bobPhase=0,this.bobAmp=0,this.landOffset=0,this.landVel=0,this.lean=0,this.shake=0,this.time=0,this.wasInWater=!1,this.syncCamera()}applyLook(t,e,i){this.yaw-=t*i,this.pitch-=e*i,this.pitch=Ji(this.pitch,-1.48,1.48),this.yaw>Math.PI&&(this.yaw-=Math.PI*2),this.yaw<-Math.PI&&(this.yaw+=Math.PI*2)}addLook(t,e){this.yaw+=t,this.pitch=Ji(this.pitch+e,-1.48,1.48),this.yaw>Math.PI&&(this.yaw-=Math.PI*2),this.yaw<-Math.PI&&(this.yaw+=Math.PI*2)}kick(t,e=0){this.pitch=Ji(this.pitch+t,-1.48,1.48),this.yaw+=e}addShake(t){this.shake=Math.min(1.25,Math.max(this.shake,t))}damage(t,e=0,i=0,n=0){return this.dead?!1:(this.health=Math.max(0,this.health-t),this.regenDelay=ve.regenDelay,this.regenerating=!1,this.vel.x+=e,this.vel.z+=i,this.vel.y=Math.max(this.vel.y,n),n>.5&&(this.grounded=!1),this.health<=0)}_forEachNear(t){let e=this.world.blocks,i=Math.round(this.pos.x/2.4),n=Math.round(this.pos.z/2.4),r=Math.floor(this.pos.y/2.4),a=Math.floor((this.pos.y+this.height)/2.4);for(let o=i-1;o<=i+1;o++)for(let l=n-1;l<=n+1;l++)for(let c=r-1;c<=a+1;c++){let h=e.get(`${o},${c},${l}`);h&&t(h)}}_resolveOverlaps(){let t=this.radius;for(let e=0;e<2;e++){let i=!1;if(this._forEachNear(n=>{let r=n.mesh.position.x,a=n.mesh.position.y,o=n.mesh.position.z;if(this.pos.y+this.height<=a-Ee+Pe||this.pos.y>=a+Ee-Pe)return;let l=Math.min(this.pos.x+t,r+Ee)-Math.max(this.pos.x-t,r-Ee),c=Math.min(this.pos.z+t,o+Ee)-Math.max(this.pos.z-t,o-Ee);l<=Pe||c<=Pe||(l<c?(this.pos.x+=this.pos.x<r?-l:l,this.vel.x=0):(this.pos.z+=this.pos.z<o?-c:c,this.vel.z=0),i=!0)}),!i)break}}_resolveX(){let t=this.radius,e=this.vel.x;this._forEachNear(i=>{let n=i.mesh.position.x,r=i.mesh.position.y,a=i.mesh.position.z,o=this.grounded?.55:0;if(this.pos.y+this.height<=r-Ee+Pe||this.pos.y>=r+Ee-o-Pe||this.pos.z+t<=a-Ee+Pe||this.pos.z-t>=a+Ee-Pe)return;let l=n-Ee,c=n+Ee;if(!(this.pos.x+t<=l+Pe||this.pos.x-t>=c-Pe)){if(e>0)this.pos.x=l-t;else if(e<0)this.pos.x=c+t;else{let h=this.pos.x+t-l,u=c-(this.pos.x-t);this.pos.x+=u<h?u:-h}this.vel.x=0}})}_resolveZ(){let t=this.radius,e=this.vel.z;this._forEachNear(i=>{let n=i.mesh.position.x,r=i.mesh.position.y,a=i.mesh.position.z,o=this.grounded?.55:0;if(this.pos.y+this.height<=r-Ee+Pe||this.pos.y>=r+Ee-o-Pe||this.pos.x+t<=n-Ee+Pe||this.pos.x-t>=n+Ee-Pe)return;let l=a-Ee,c=a+Ee;if(!(this.pos.z+t<=l+Pe||this.pos.z-t>=c-Pe)){if(e>0)this.pos.z=l-t;else if(e<0)this.pos.z=c+t;else{let h=this.pos.z+t-l,u=c-(this.pos.z-t);this.pos.z+=u<h?u:-h}this.vel.z=0}})}_resolveY(){let t=this.radius,e=!1,i=0;this._forEachNear(r=>{let a=r.mesh.position.x,o=r.mesh.position.y,l=r.mesh.position.z;if(this.pos.x+t<=a-Ee+Pe||this.pos.x-t>=a+Ee-Pe||this.pos.z+t<=l-Ee+Pe||this.pos.z-t>=l+Ee-Pe)return;let c=o+Ee,h=o-Ee;this.pos.y<c-Pe&&this.pos.y+this.height>h+Pe?this.vel.y<=0?(this.pos.y=c,this.vel.y<-1&&(i=Math.max(i,-this.vel.y)),this.vel.y=0,e=!0):(this.pos.y=h-this.height,this.vel.y=0):Math.abs(this.pos.y-c)<=.035&&this.vel.y<=0&&(e=!0)});let n=this.world.groundHeightAt(this.pos.x,this.pos.z);return this.pos.y<=n?this.vel.y<=0&&(this.pos.y=n,this.vel.y<-1&&(i=Math.max(i,-this.vel.y)),this.vel.y=0,e=!0):this.pos.y-n<=.035&&this.vel.y<=0&&(e=!0),this.grounded=e,i}update(t,e,i){this.time+=t,!this.dead&&this.health<ve.maxHealth?(this.regenDelay=Math.max(0,this.regenDelay-t),this.regenDelay<=0?(this.health=Math.min(ve.maxHealth,this.health+ve.regenRate*t),this.regenerating=!0):this.regenerating=!1):(this.regenerating=!1,this.regenDelay=Math.max(0,this.regenDelay-t));let n=0,r=0;i&&(n=(e.isDown("KeyW")?1:0)-(e.isDown("KeyS")?1:0),r=(e.isDown("KeyD")?1:0)-(e.isDown("KeyA")?1:0));let a=i&&!this.aiming&&n>.1&&(e.isDown("ShiftLeft")||e.isDown("ShiftRight"));this.sprinting=a&&this.grounded;let o=this.aiming?ve.aimSpeed:a?ve.sprintSpeed:ve.walkSpeed,l=0,c=0;if(n!==0||r!==0){let A=Math.sin(this.yaw),U=Math.cos(this.yaw);l=-A*n+U*r,c=-U*n-A*r;let O=Math.hypot(l,c)||1;l/=O,c/=O}if(this.moving=l!==0||c!==0,this.moving){let A=(this.grounded?ve.groundAccel:ve.airAccel)*t;this.vel.x=kd(this.vel.x,l*o,A),this.vel.z=kd(this.vel.z,c*o,A)}else if(this.grounded){let A=Math.exp(-13*t);this.vel.x*=A,this.vel.z*=A,Math.abs(this.vel.x)<.015&&(this.vel.x=0),Math.abs(this.vel.z)<.015&&(this.vel.z=0)}else{let A=Math.exp(-.25*t);this.vel.x*=A,this.vel.z*=A}let h=i&&e.isDown("Space");h&&!this.jumpLatch&&this.grounded&&(this.vel.y=ve.jumpSpeed,this.grounded=!1,this.jumpLatch=!0,this.audio.jump()),h||(this.jumpLatch=!1),this.grounded||(this.vel.y-=ve.gravity*t),this.vel.y<-32&&(this.vel.y=-32);let u=this.pos.x;this.pos.x+=this.vel.x*t,this._resolveX(),this.pos.y+.62<this.world.groundHeightAt(this.pos.x,this.pos.z)&&this.world.groundHeightAt(this.pos.x,this.pos.z)>this.world.groundHeightAt(u,this.pos.z)+.02&&(this.pos.x=u,this.vel.x=0),this.pos.x<ne.minX?(this.pos.x=ne.minX,this.vel.x<0&&(this.vel.x=0)):this.pos.x>ne.maxX&&(this.pos.x=ne.maxX,this.vel.x>0&&(this.vel.x=0));let d=this.pos.z;this.pos.z+=this.vel.z*t,this._resolveZ(),this.pos.y+.62<this.world.groundHeightAt(this.pos.x,this.pos.z)&&this.world.groundHeightAt(this.pos.x,this.pos.z)>this.world.groundHeightAt(this.pos.x,d)+.02&&(this.pos.z=d,this.vel.z=0);let f=this.world.zMin??ne.minZ,p=this.world.zMax??ne.maxZ;this.pos.z<f?(this.pos.z=f,this.vel.z<0&&(this.vel.z=0)):this.pos.z>p&&(this.pos.z=p,this.vel.z>0&&(this.vel.z=0));let y=this.world.pushOutOfBarrels(this.pos,this.radius,this.height),m=this.world.cars.pushOutOfCars(this.pos,this.radius,this.height);(y||m)&&(this._resolveOverlaps(),this.pos.x=Ji(this.pos.x,ne.minX,ne.maxX),this.pos.z=Ji(this.pos.z,this.world.zMin??ne.minZ,this.world.zMax??ne.maxZ));let g=this.grounded,_=this.vel.y;this.grounded=!1,this.pos.y+=this.vel.y*t,this._resolveY();let w=this.pos.y<wt.water-.18&&this.world.inCanal(this.pos.x,this.pos.z);if(w&&!this.wasInWater&&this.world.fx.waterSplash(new L(this.pos.x,wt.water,this.pos.z),1),this.wasInWater=w,!g&&this.grounded){let A=Math.abs(_);if(A>3.2){let U=Ji(A/16,.25,1);this.landVel-=A*.034,this.audio.land(U),this.addShake(Math.min(.35,A*.018))}}let v=Math.hypot(this.vel.x,this.vel.z);this.speed2d=v;let T=this.grounded?Ji(v/ve.walkSpeed,0,1.5):0;this.bobAmp+=(T-this.bobAmp)*(1-Math.exp(-10*t)),this.grounded&&v>.4&&(this.bobPhase+=t*(3.4+v*1.1)),this.landVel+=(-this.landOffset*110-this.landVel*15)*t,this.landOffset=Ji(this.landOffset+this.landVel*t,-.24,.12);let S=Math.cos(this.yaw),x=Math.sin(this.yaw),M=this.vel.x*S-this.vel.z*x,I=Ji(M/ve.sprintSpeed,-1,1)*(this.aiming?.004:.011);this.lean+=(I-this.lean)*(1-Math.exp(-9*t)),this.shake=Math.max(0,this.shake-t*(1.6+this.shake*2.2)),this.syncCamera()}syncCamera(){let t=this.camera,e=this.aiming?.35:1,i=this.bobAmp*e,n=Math.sin(this.bobPhase*2)*.022*i,r=Math.cos(this.bobPhase)*.018*i,a=Math.sin(this.yaw),o=Math.cos(this.yaw);t.position.set(this.pos.x+o*r,this.pos.y+this.eye+n+this.landOffset,this.pos.z-a*r);let l=this.time,c=this.shake,h=(Math.sin(l*73.1)*.6+Math.sin(l*41.7+1.3)*.4)*.034*c,u=(Math.sin(l*61.3+.7)*.6+Math.sin(l*37.1+2.1)*.4)*.028*c,d=Math.sin(l*55.9+.4)*.03*c,f=Math.cos(this.bobPhase)*.006*i;t.rotation.set(Ji(this.pitch+h,-1.52,1.52),this.yaw+u,this.lean+d+f)}eyePosition(t=new L){return t.copy(this.camera.position)}get speedRatio(){return Ji(this.speed2d/ve.walkSpeed,0,1.6)}};var Ml=class{constructor(t){this.canvas=t,this.keys=new Set,this.pressed=new Set,this.mouseDX=0,this.mouseDY=0,this.left=!1,this.right=!1,this.leftPressed=!1,this.rightPressed=!1,this.wheel=0,this.fallbackLook=!1;let e=new Set(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"]);window.addEventListener("keydown",i=>{i.target&&["INPUT","TEXTAREA","SELECT"].includes(i.target.tagName)||(e.has(i.code)&&i.preventDefault(),i.repeat||(this.keys.add(i.code),this.pressed.add(i.code)))}),window.addEventListener("keyup",i=>{this.keys.delete(i.code)}),window.addEventListener("blur",()=>{this.keys.clear(),this.left=!1,this.right=!1}),window.addEventListener("mousemove",i=>{document.pointerLockElement===this.canvas&&(this.mouseDX+=i.movementX||0,this.mouseDY+=i.movementY||0)}),window.addEventListener("mousedown",i=>{i.target!==this.canvas&&document.pointerLockElement!==this.canvas||(i.button===0?(this.left=!0,this.leftPressed=!0):i.button===2&&(this.right=!0,this.rightPressed=!0))}),window.addEventListener("mouseup",i=>{i.button===0?this.left=!1:i.button===2&&(this.right=!1)}),window.addEventListener("contextmenu",i=>{i.preventDefault()}),window.addEventListener("wheel",i=>{i.target!==this.canvas&&document.pointerLockElement!==this.canvas||(i.preventDefault(),i.deltaY!==0&&(this.wheel+=Math.sign(i.deltaY)))},{passive:!1})}isDown(t){return this.keys.has(t)}wasPressed(t){return this.pressed.has(t)}endFrame(){this.pressed.clear(),this.mouseDX=0,this.mouseDY=0,this.leftPressed=!1,this.rightPressed=!1,this.wheel=0}reset(){this.keys.clear(),this.pressed.clear(),this.mouseDX=0,this.mouseDY=0,this.left=!1,this.right=!1,this.leftPressed=!1,this.rightPressed=!1,this.wheel=0}};var Sl=Ke.clamp,Qs=Ke.lerp,Zx=new L,$x={rocket:{scale:.8,hipPos:[.415,-.315,-.73],aimPos:[.185,-.195,-.66],hipRot:[.02,.115,-.035],aimRot:[.015,.06,-.012],recoilZ:.095,recoilY:.02,recoilX:.115,recoilRz:.045,flashSize:.72,muzzle:[0,.005,-.72],reloadY:.26,reloadZ:.04,reloadX:.62,reloadRz:-.42,reloadRy:.2,bobX:.0085,bobY:.012,sway:1},nailer:{scale:1,hipPos:[.315,-.29,-.56],aimPos:[.13,-.16,-.5],hipRot:[.015,.075,-.02],aimRot:[.012,.035,-.008],recoilZ:.042,recoilY:.009,recoilX:.036,recoilRz:.018,flashSize:.34,muzzle:[0,.02,-.73],reloadY:.2,reloadZ:.035,reloadX:.5,reloadRz:-.52,reloadRy:.18,bobX:.0065,bobY:.009,sway:.75},grenade:{scale:.92,hipPos:[.36,-.305,-.64],aimPos:[.16,-.185,-.56],hipRot:[.02,.095,-.03],aimRot:[.012,.045,-.01],recoilZ:.11,recoilY:.022,recoilX:.14,recoilRz:.05,flashSize:.6,muzzle:[0,.01,-.73],reloadY:.26,reloadZ:.04,reloadX:.58,reloadRz:-.36,reloadRy:.2,bobX:.008,bobY:.012,sway:.9},seeker:{scale:.86,hipPos:[.41,-.315,-.64],aimPos:[.18,-.195,-.56],hipRot:[.02,.11,-.03],aimRot:[.014,.05,-.01],recoilZ:.085,recoilY:.018,recoilX:.1,recoilRz:.038,flashSize:.48,muzzle:[0,.085,-.7],reloadY:.26,reloadZ:.04,reloadX:.6,reloadRz:-.4,reloadRy:.2,bobX:.0082,bobY:.0115,sway:.9},laser:{scale:.95,hipPos:[.34,-.3,-.6],aimPos:[.145,-.18,-.54],hipRot:[.015,.085,-.022],aimRot:[.01,.045,-.008],recoilZ:.022,recoilY:.005,recoilX:.018,recoilRz:.01,flashSize:.26,muzzle:[0,.055,-.79],reloadY:.2,reloadZ:.035,reloadX:.52,reloadRz:-.44,reloadRy:.16,bobX:.0062,bobY:.0086,sway:.7}},bl=class{constructor(t,e){this.camera=t,this.glowTexture=e,this.group=new qt,this.group.name="weapon-viewmodels",t.add(this.group),this.visible=!0,this.time=0,this.current="rocket",this.prevWeapon="rocket",this.switchT=0,this.recoil=0,this.flash=0,this.flashSeed=1,this.swayX=0,this.swayY=0,this.aimBlend=0,this.states={},this.models={},this._createMaterials();for(let i of ii){let n=Js[i];this.states[i]={def:n,ammo:n.magSize,reloading:!1,reloadT:0,cooldown:0};let r=$x[i],a=new qt;a.name=`viewmodel-${i}`,a.scale.setScalar(r.scale),this.group.add(a);let l={rocket:this._buildRocket,nailer:this._buildNailer,grenade:this._buildGrenade,seeker:this._buildSeeker,laser:this._buildLaser}[i].call(this,a,r);l.root=a,l.pose=r,l.flashSprite=this._makeFlash(a,r),i==="laser"?l.flashSprite.material.color.set(9304063):i==="seeker"&&l.flashSprite.material.color.set(16761466),l.muzzleAnchor=new We,l.muzzleAnchor.position.set(...r.muzzle),a.add(l.muzzleAnchor),this.models[i]=l}this.reset(),this._applyTransform(0)}get def(){return this.states[this.current].def}get state(){return this.states[this.current]}get ammo(){return this.state.ammo}get reloading(){return this.state.reloading}get cooldown(){return this.state.cooldown}get reloadProgress(){let t=this.state;return t.reloading?Sl(t.reloadT/t.def.reloadTime,0,1):0}get switchProgress(){return this.switchT}reset(){for(let t of ii){let e=this.states[t];e.ammo=e.def.magSize,e.reloading=!1,e.reloadT=0,e.cooldown=0;let i=this.models[t];t==="grenade"&&i.drum&&(i.drumTarget=0,i.drum.rotation.z=0),i.flashSprite.visible=!1,i.flashSprite.material.opacity=0}this.current="rocket",this.prevWeapon="rocket",this.switchT=0,this.recoil=0,this.flash=0,this.swayX=0,this.swayY=0,this.aimBlend=0,this._syncVisibility()}setVisible(t){if(this.visible=!!t,this._syncVisibility(),!t)for(let e of ii){let i=this.models[e].flashSprite;i.visible=!1,i.material.opacity=0}}_syncVisibility(){for(let t of ii)this.models[t].root.visible=this.visible&&t===this.current}select(t){if(!Js[t]||t===this.current)return!1;let e=this.state;e.reloading&&(e.reloading=!1,e.reloadT=0),this.prevWeapon=this.current,this.current=t,this.switchT=1,this.recoil=0,this.flash=0,this.aimBlend=0,this.swayX=0,this.swayY=0;for(let i of ii){let n=this.models[i].flashSprite;n.visible=!1,n.material.opacity=0}return this._syncVisibility(),!0}cycle(t){let e=ii.indexOf(this.current),i=ii[(e+t+ii.length)%ii.length];return this.select(i)}canFire(){return!this.reloading&&this.cooldown<=0&&this.ammo>0&&this.switchT<=.2}fire(){if(!this.canFire())return!1;let t=this.state,e=t.def;if(t.ammo--,t.cooldown=e.cooldown,this.recoil=1,this.flash=1,this.flashSeed=Math.random()*Math.PI*2,e.id==="grenade"){let i=this.models.grenade;i.drum&&(i.drumTarget+=Math.PI/3)}return t.ammo<=0&&this.startReload(),!0}startReload(){let t=this.state;return t.reloading||t.ammo>=t.def.magSize?!1:(t.reloading=!0,t.reloadT=0,!0)}getMuzzleWorld(t=Zx){return this.models[this.current].muzzleAnchor.getWorldPosition(t)}update(t,e={}){this.time+=t;let i=this.state,n=i.def;i.cooldown=Math.max(0,i.cooldown-t),i.reloading&&(i.reloadT+=t,i.reloadT>=n.reloadTime&&(i.reloadT=n.reloadTime,i.reloading=!1,i.ammo=n.magSize)),this.switchT=Math.max(0,this.switchT-t/.26);let r=n.kind==="hitscan"||n.kind==="laser"?17:9.5;this.recoil*=Math.exp(-r*t),this.recoil<.002&&(this.recoil=0);let a=n.kind==="laser"?.06:n.kind==="hitscan"?.052:.075;this.flash=Math.max(0,this.flash-t/a);let o=!!e.aiming;this.aimBlend+=((o?1:0)-this.aimBlend)*(1-Math.exp(-14*t));let l=Sl((e.lookDX||0)*.028,-1,1),c=Sl((e.lookDY||0)*.028,-1,1),h=1-Math.exp(-12*t);this.swayX+=(l-this.swayX)*h,this.swayY+=(c-this.swayY)*h;let u=this.models.grenade;u.drum&&(u.drum.rotation.z+=(u.drumTarget-u.drum.rotation.z)*(1-Math.exp(-16*t))),this._applyTransform(t,e)}_applyTransform(t,e={}){let i=this.current,n=this.models[i],r=n.pose,a=this.state,o=a.def,l=this.aimBlend,c=1-.65*l,h=Qs(r.hipPos[0],r.aimPos[0],l),u=Qs(r.hipPos[1],r.aimPos[1],l),d=Qs(r.hipPos[2],r.aimPos[2],l),f=Qs(r.hipRot[0],r.aimRot[0],l),p=Qs(r.hipRot[1],r.aimRot[1],l),y=Qs(r.hipRot[2],r.aimRot[2],l),m=(e.bobAmp??0)*c,g=e.bobPhase??0,_=h+Math.sin(g)*r.bobX*m,w=u-Math.abs(Math.sin(g))*r.bobY*m,v=d,T=r.sway*c;_-=this.swayX*.026*T,w+=this.swayY*.02*T;let S=f+this.swayY*.055*T,x=p-this.swayX*.07*T,M=y-this.swayX*.045*T,I=this.recoil;if(v+=I*r.recoilZ,w+=I*r.recoilY,S+=I*r.recoilX,M+=I*r.recoilRz,x+=I*.015,this.switchT>0){let U=this.switchT*this.switchT;w-=U*.26,v+=U*.04,S+=U*.45,M+=U*.16}if(a.reloading){let U=Sl(a.reloadT/o.reloadTime,0,1),O=Math.sin(Math.PI*U),N=Math.pow(O,1.25),k=Math.sin(U*Math.PI*6)*.014*(1-O)*O;_-=N*.05+k,w-=N*r.reloadY,v+=N*r.reloadZ,S+=N*r.reloadX,M+=N*r.reloadRz,x+=N*r.reloadRy}w+=Math.sin(this.time*1.7)*.0035*(1-.5*l),M+=Math.sin(this.time*1.1)*.004,n.root.position.set(_,w,v),n.root.rotation.set(S,x,M);let A=n.flashSprite;if(this.flash>.01){let U=this.flash;A.visible=!0,A.material.opacity=Math.pow(U,.65),A.material.rotation=this.flashSeed+(1-U)*2.4;let O=r.flashSize*(.8+(1-U)*.55);A.scale.setScalar(O),A.position.set(r.muzzle[0]+Math.sin(this.flashSeed)*.03*(o.kind==="hitscan"?.5:1),r.muzzle[1]+Math.cos(this.flashSeed)*.03*(o.kind==="hitscan"?.5:1),r.muzzle[2]-(1-U)*.12)}else A.visible=!1}_createMaterials(){let t=e=>new nt({fog:!1,...e});this.mats={body:t({color:4015673,roughness:.5,metalness:.32}),bodyDark:t({color:2501669,roughness:.55,metalness:.3}),dark:t({color:1645343,roughness:.44,metalness:.5}),steel:t({color:8883859,roughness:.34,metalness:.72}),rubber:t({color:1315859,roughness:.92,metalness:.02}),orange:t({color:16742956,roughness:.42,metalness:.18,emissive:16730890,emissiveIntensity:.55}),lens:t({color:3807750,roughness:.3,metalness:.1,emissive:16757309,emissiveIntensity:3}),cream:t({color:14208955,roughness:.7,metalness:.05}),cyan:t({color:801862,roughness:.28,metalness:.15,emissive:5237247,emissiveIntensity:3}),cyanDim:t({color:1195849,roughness:.36,metalness:.2,emissive:3066080,emissiveIntensity:1.1})}}_flashSprite(t,e){let i=new Qe({map:this.glowTexture,color:16765578,blending:me,transparent:!0,opacity:0,depthTest:!1,depthWrite:!1,fog:!1}),n=new hi(i);return n.position.set(e.muzzle[0],e.muzzle[1],e.muzzle[2]),n.visible=!1,n.renderOrder=30,t.add(n),n}_kit(t){return{add:(r,a=0,o=0,l=0,c=0,h=0,u=0)=>(r.position.set(a,o,l),r.rotation.set(c,h,u),r.castShadow=!1,r.receiveShadow=!1,t.add(r),r),box:(r,a,o,l)=>new ot(new Jt(r,a,o),l),zCyl:(r,a,o,l,c=20)=>{let h=new ae(r,a,o,c);return h.rotateX(Math.PI/2),new ot(h,l)}}}_makeFlash(t,e){return this._flashSprite(t,e)}_buildRocket(t,e){let i=this.mats,{add:n,box:r,zCyl:a}=this._kit(t);n(a(.078,.086,.9,i.body),0,0,-.1),n(a(.092,.112,.11,i.dark),0,0,-.6),n(a(.104,.104,.026,i.orange),0,0,-.532),n(a(.089,.089,.028,i.orange),0,0,-.4),n(a(.087,.087,.022,i.cream),0,0,-.335),n(a(.09,.09,.04,i.steel),0,0,-.08),n(a(.089,.089,.026,i.orange),0,0,.14),n(a(.108,.09,.1,i.dark),0,0,.385),n(a(.112,.112,.028,i.steel),0,0,.332),n(r(.055,.034,.56,i.dark),0,.102,-.07),n(r(.075,.05,.055,i.dark),0,.135,.145),n(r(.018,.07,.05,i.steel),.033,.168,.145),n(r(.018,.07,.05,i.steel),-.033,.168,.145),n(r(.078,.018,.05,i.steel),0,.2,.145),n(r(.028,.1,.035,i.steel),0,.16,-.35),n(r(.048,.024,.06,i.dark),0,.12,-.35),n(r(.02,.022,.03,i.lens),0,.218,-.35),n(r(.022,.096,.3,i.bodyDark),.092,-.006,-.06);for(let o=0;o<3;o++)n(r(.012,.016,.075,i.dark),.106,.025-o*.03,-.14);for(let o of[-.18,.06])n(a(.016,.016,.026,i.steel,10),.108,-.005,o,0,0,Math.PI/2);return n(r(.02,.08,.24,i.bodyDark),-.09,-.006,-.02),n(r(.05,.036,.42,i.dark),0,-.098,-.12),n(r(.072,.2,.095,i.rubber),0,-.175,.085,-.22,0,0),n(r(.07,.026,.12,i.dark),0,-.102,.02),n(r(.018,.06,.026,i.steel),0,-.098,.055,-.35,0,0),n(r(.06,.07,.035,i.body),0,-.14,.27,.15,0,0),n(a(.05,.065,.03,i.rubber),0,0,.45),{}}_buildNailer(t,e){let i=this.mats,{add:n,box:r,zCyl:a}=this._kit(t);n(r(.105,.15,.44,i.body),0,.02,.02),n(r(.112,.045,.2,i.bodyDark),0,.02,.11),n(r(.055,.036,.46,i.dark),0,.112,0),n(r(.07,.058,.045,i.dark),0,.155,.12),n(r(.017,.065,.05,i.steel),.031,.186,.12),n(r(.017,.065,.05,i.steel),-.031,.186,.12),n(r(.078,.017,.05,i.steel),0,.218,.12),n(r(.026,.086,.032,i.steel),0,.155,-.31),n(r(.018,.018,.028,i.lens),0,.202,-.31),n(r(.095,.092,.27,i.bodyDark),0,.012,-.335);for(let o=0;o<3;o++)n(r(.012,.015,.085,i.orange),.052,.038-o*.027,-.335),n(r(.012,.015,.085,i.dark),-.052,.038-o*.027,-.335);return n(r(.05,.034,.34,i.dark),0,-.055,-.28),n(a(.03,.03,.38,i.steel,12),0,.02,-.46),n(a(.052,.056,.1,i.dark,12),0,.02,-.665),n(a(.058,.058,.022,i.orange,12),0,.02,-.62),n(a(.04,.04,.03,i.steel,12),0,.02,-.6),n(r(.065,.24,.115,i.steel),0,-.155,-.065,.2,0,0),n(r(.072,.032,.122,i.orange),0,-.262,-.043,.2,0,0),n(r(.012,.1,.06,i.dark),.036,-.15,-.066,.2,0,0),n(r(.012,.1,.06,i.dark),-.036,-.15,-.066,.2,0,0),n(r(.062,.17,.082,i.rubber),0,-.15,.14,-.28,0,0),n(r(.04,.02,.12,i.dark),0,-.085,.08),n(r(.018,.055,.024,i.steel),0,-.095,.065,-.32,0,0),n(r(.052,.094,.16,i.bodyDark),0,.02,.325),n(r(.064,.13,.035,i.rubber),0,0,.418),n(r(.022,.03,.17,i.steel),0,.085,.34),n(r(.012,.018,.13,i.orange),.055,.064,-.02),n(r(.012,.018,.13,i.orange),-.055,.064,-.02),n(r(.013,.04,.07,i.steel),.055,.03,.055),{}}_buildGrenade(t,e){let i=this.mats,{add:n,box:r,zCyl:a}=this._kit(t);n(r(.12,.17,.3,i.body),0,0,.2),n(r(.095,.115,.2,i.bodyDark),0,-.02,.37),n(r(.11,.15,.035,i.rubber),0,-.02,.478),n(r(.13,.05,.12,i.bodyDark),0,.07,.11),n(a(.112,.102,.42,i.dark,20),0,.01,-.36),n(a(.118,.118,.03,i.orange,20),0,.01,-.5),n(a(.115,.115,.022,i.cream,20),0,.01,-.435),n(a(.12,.138,.095,i.steel,20),0,.01,-.6);let o=new qt;o.position.set(0,.01,-.08);let l=a(.135,.135,.34,i.body,20);o.add(l);let c=a(.141,.141,.028,i.steel,20);c.position.z=-.155,o.add(c);let h=a(.141,.141,.028,i.steel,20);h.position.z=.155,o.add(h);let u=a(.045,.045,.365,i.orange,12);o.add(u);for(let d=0;d<6;d++){let f=d/6*Math.PI*2,p=a(.044,.044,.372,i.dark,10);p.position.set(Math.cos(f)*.073,Math.sin(f)*.073,0),o.add(p);let y=a(.03,.03,.02,i.orange,8);y.position.set(Math.cos(f)*.073,Math.sin(f)*.073,-.185),o.add(y)}return t.add(o),n(r(.045,.035,.55,i.dark),0,.185,.02),n(r(.042,.085,.055,i.dark),0,.15,.22),n(r(.042,.085,.055,i.dark),0,.15,-.2),n(r(.065,.02,.06,i.steel),0,.235,.22),n(r(.026,.075,.032,i.steel),0,.235,-.23),n(r(.018,.018,.026,i.lens),0,.282,-.23),n(r(.075,.2,.095,i.rubber),0,-.17,.17,-.25,0,0),n(r(.045,.022,.13,i.dark),0,-.098,.12),n(r(.02,.06,.026,i.steel),0,-.108,.1,-.32,0,0),n(r(.014,.03,.14,i.orange),.066,.03,.19),n(r(.014,.03,.14,i.orange),-.066,.03,.19),n(r(.016,.085,.09,i.steel),.066,-.025,.14),{drum:o,drumTarget:0}}_buildSeeker(t,e){let i=this.mats,{add:n,box:r,zCyl:a}=this._kit(t);n(r(.15,.16,.5,i.body),0,.02,.05),n(r(.12,.05,.28,i.bodyDark),0,.125,.08);for(let o of[.045,.145])n(a(.072,.072,.56,i.dark,16),-.005,o,-.3),n(a(.08,.08,.035,i.orange,16),-.005,o,-.55),n(a(.074,.074,.02,i.steel,16),-.005,o,-.585),n(a(.045,.03,.03,i.cyanDim,12),-.005,o,-.596);return n(r(.07,.115,.22,i.bodyDark),.105,.075,-.12),n(a(.036,.036,.03,i.cyan,12),.105,.08,-.24),n(r(.05,.035,.34,i.dark),0,.205,0),n(r(.035,.075,.045,i.dark),0,.18,.18),n(r(.035,.075,.045,i.dark),0,.18,-.15),n(r(.068,.19,.09,i.rubber),0,-.155,.17,-.26,0,0),n(r(.042,.022,.12,i.dark),0,-.092,.12),n(r(.02,.055,.026,i.steel),0,-.102,.1,-.32,0,0),n(r(.08,.11,.16,i.bodyDark),0,.02,.36),n(r(.095,.135,.035,i.rubber),0,-.005,.455),n(r(.012,.025,.14,i.orange),.077,.05,.12),n(r(.012,.025,.14,i.orange),-.077,.05,.12),{}}_buildLaser(t,e){let i=this.mats,{add:n,box:r,zCyl:a}=this._kit(t);n(r(.105,.15,.36,i.body),0,.02,.14),n(r(.09,.11,.15,i.bodyDark),0,.02,.36),n(r(.102,.145,.03,i.rubber),0,.02,.442),n(a(.048,.048,.24,i.cyanDim,14),.078,.01,.12),n(a(.054,.054,.026,i.steel,14),.078,.01,0),n(a(.054,.054,.026,i.steel,14),.078,.01,.24),n(r(.12,.13,.36,i.bodyDark),0,.035,-.17),n(r(.13,.035,.22,i.dark),0,.105,-.17),n(r(.035,.045,.44,i.steel),-.048,.055,-.42),n(r(.035,.045,.44,i.steel),.048,.055,-.42),n(r(.085,.022,.36,i.dark),0,.025,-.42);for(let o=0;o<4;o++)n(a(.052,.052,.024,i.cyan,14),0,.055,-.32-o*.085),n(a(.062,.062,.014,i.steel,14),0,.055,-.354-o*.085);return n(a(.034,.034,.03,i.cyan,14),0,.055,-.64),n(a(.048,.055,.045,i.dark,14),0,.055,-.615),n(r(.055,.055,.16,i.dark),0,.155,-.08),n(r(.04,.03,.04,i.cyan),0,.16,-.16),n(r(.02,.055,.04,i.steel),-.035,.14,.02),n(r(.02,.055,.04,i.steel),.035,.14,.02),n(r(.066,.18,.085,i.rubber),0,-.14,.15,-.26,0,0),n(r(.04,.02,.12,i.dark),0,-.08,.1),n(r(.018,.05,.024,i.steel),0,-.09,.085,-.32,0,0),n(r(.016,.028,.1,i.orange),.064,.07,-.11),n(r(.016,.028,.1,i.orange),-.064,.07,-.11),{}}};var ph=new L(0,1,0),Hd=new Oe,Gd=new L,ea=new L;function Kx(s,t,e){let i=t.length();i<1e-5||(Gd.copy(t).divideScalar(i),Hd.setFromAxisAngle(Gd,i*e),s.premultiply(Hd).normalize())}var wl=class{constructor(t,e){this.scene=t,this.group=new qt,this.group.name="projectiles",t.add(this.group),this.rockets=[],this.glowTexture=e,this.bodyMat=new nt({color:3686708,roughness:.5,metalness:.35}),this.noseMat=new nt({color:16739106,roughness:.38,metalness:.25,emissive:16730634,emissiveIntensity:.55}),this.bandMat=new nt({color:14274490,roughness:.65,metalness:.1}),this.finMat=new nt({color:1842978,roughness:.5,metalness:.4}),this.grenadeMat=new nt({color:4015673,roughness:.45,metalness:.4}),this.grenadeBandMat=new nt({color:16742956,roughness:.4,metalness:.2,emissive:16730634,emissiveIntensity:.4}),this.bodyGeo=new ae(.062,.062,.56,12),this.noseGeo=new Bs(.062,.2,12),this.bandGeo=new ae(.064,.064,.035,12),this.finGeo=new Jt(.11,.2,.018),this.nozzleGeo=new ae(.05,.068,.06,10),this.nadeGeo=new yi(.145,14,10),this.nadeBandGeo=new ae(.15,.15,.08,16),this.missileMat=new nt({color:14341834,roughness:.42,metalness:.35}),this.missileNoseMat=new nt({color:16735524,roughness:.35,metalness:.25,emissive:16728330,emissiveIntensity:.8}),this.missileDarkMat=new nt({color:2106410,roughness:.5,metalness:.45}),this.missileGeo=new ae(.052,.052,.62,12),this.missileNoseGeo=new Bs(.052,.19,12),this.missileFinGeo=new Jt(.12,.16,.016)}_makeMissileGroup(){let t=new qt,e=(n,r=0,a=0,o=0)=>(n.position.set(r,a,o),t.add(n),n);e(new ot(this.missileGeo,this.missileMat),0,0,0),e(new ot(this.missileNoseGeo,this.missileNoseMat),0,.4,0),e(new ot(new ae(.056,.056,.05,12),this.missileDarkMat),0,.12,0),e(new ot(new ae(.056,.056,.035,12),this.missileNoseMat),0,-.08,0);for(let n=0;n<4;n++){let r=new qt;r.rotation.y=n*Math.PI/2;let a=new ot(this.missileFinGeo,this.missileDarkMat);a.position.set(.09,-.26,0),r.add(a),t.add(r)}let i=this._makeGlow(9433599,.75,.9);return i.position.y=-.4,t.add(i),t}_makeGlow(t,e,i){let n=new Qe({map:this.glowTexture,color:t,blending:me,transparent:!0,opacity:i,depthWrite:!1,fog:!1}),r=new hi(n);return r.scale.setScalar(e),r}_makeRocketGroup(){let t=new qt,e=(r,a=0,o=0,l=0)=>(r.position.set(a,o,l),t.add(r),r);e(new ot(this.bodyGeo,this.bodyMat),0,0,0),e(new ot(this.noseGeo,this.noseMat),0,.38,0),e(new ot(this.bandGeo,this.bandMat),0,.14,0);for(let r=0;r<4;r++){let a=new qt;a.rotation.y=r*Math.PI/2;let o=new ot(this.finGeo,this.finMat);o.position.set(.085,-.2,0),a.add(o),t.add(a)}let i=new ot(this.nozzleGeo,this.finMat);i.position.y=-.3,t.add(i);let n=this._makeGlow(16765578,.85,.95);return n.position.y=-.42,t.add(n),t}_makeGrenadeGroup(){let t=new qt,e=new ot(this.nadeGeo,this.grenadeMat);t.add(e);let i=new ot(this.nadeBandGeo,this.grenadeBandMat);i.rotation.x=Math.PI/2,t.add(i);let n=new ot(new ae(.06,.07,.07,10),this.finMat);n.position.y=.14,t.add(n);let r=this._makeGlow(16751162,.62,.7);return t.add(r),t}spawn(t,e,i){let n=e.clone().normalize();if(i.kind==="grenade"){let a=this._makeGrenadeGroup();a.position.copy(t),a.quaternion.setFromEuler(new Di(Math.random()*3,Math.random()*3,Math.random()*3)),this.group.add(a),this.rockets.push({kind:"grenade",def:i,group:a,pos:t.clone(),vel:n.clone().multiplyScalar(i.projectileSpeed),dir:n,age:0,fuse:i.fuse,trailAcc:0,bounceCooldown:0,alive:!0,spin:new L((Math.random()-.5)*9,(Math.random()-.5)*6,(Math.random()-.5)*9)});return}if(i.kind==="seeker"){let a=this._makeMissileGroup();a.position.copy(t),a.quaternion.setFromUnitVectors(ph,n),this.group.add(a),this.rockets.push({kind:"seeker",def:i,group:a,pos:t.clone(),vel:n.clone().multiplyScalar(i.projectileSpeed),dir:n.clone(),age:0,trailAcc:0,alive:!0,target:null,reacquire:0,roll:0});return}let r=this._makeRocketGroup();r.position.copy(t),r.quaternion.setFromUnitVectors(ph,n),this.group.add(r),this.rockets.push({kind:"rocket",def:i,group:r,pos:t.clone(),vel:n.clone().multiplyScalar(i.projectileSpeed),dir:n,age:0,trailAcc:0,alive:!0})}_kill(t){t.alive=!1,t.group.visible=!1}update(t,e){for(let i of this.rockets)i.alive&&(i.age+=t,i.kind==="grenade"?this._updateGrenade(i,t,e):this._updateRocket(i,t,e));for(let i=this.rockets.length-1;i>=0;i--)this.rockets[i].alive||(this.group.remove(this.rockets[i].group),this.rockets.splice(i,1))}_steerSeeker(t,e,i){let n=t.def.homing||{},r=i.enemies;if(t.reacquire-=e,t.target&&!t.target.alive&&(t.target=null),r&&(!t.target||t.reacquire<=0)&&(t.reacquire=n.reacquire??.28,t.target||(t.target=r.nearestTarget(t.pos,n.acquireRange??120,t.dir,n.coneDeg??110))),t.target){ea.copy(t.target.pos).sub(t.pos);let a=ea.length();if(a>.05){ea.divideScalar(a);let l=Math.max(-1,Math.min(1,t.dir.dot(ea))),c=Math.acos(l);if(c>1e-4){let h=Math.min(1,(n.turnRate??2.8)*e/c);t.dir.lerp(ea,h).normalize()}}let o=Math.min(n.speedMax??54,t.vel.length()+28*e);t.vel.copy(t.dir).multiplyScalar(Math.max(t.def.projectileSpeed,o))}t.group.quaternion.setFromUnitVectors(ph,t.dir)}_updateRocket(t,e,i){let n=t.def,r=n.rocketRadius??.085;t.kind==="seeker"&&this._steerSeeker(t,e,i);let a=t.vel.length()*e,o=Math.max(1,Math.min(10,Math.ceil(a/.4))),l=e/o;for(let c=0;c<o&&t.alive;c++){for(t.pos.addScaledVector(t.vel,l),t.trailAcc+=l;t.trailAcc>=.02;)t.trailAcc-=.02,i.fx.rocketTrail(t.pos,t.vel);let h=t.pos,u=null,d=h;if(i.world.inCanal(h.x,h.z)&&h.y<=wt.water+.07)d=new L(h.x,wt.water+.04,h.z),u={type:"water"};else if(h.y<=i.world.groundHeightAt(h.x,h.z)+.08)h.y=i.world.groundHeightAt(h.x,h.z)+.075,d=h,u={type:"ground"};else if(i.world.hitsPerimeter(h,.34,1.45))u={type:"wall"};else if(i.world.outOfBounds(h,8,78))u={type:"out"};else{let f=i.world.sphereHit(h,r+.03);if(f)u={type:"block",block:f},d=h;else{let p=i.world.carHit(h,r+.06);if(p)u={type:"car",car:p},d=p.pos.clone();else{let y=i.world.barrelHit(h,r+.02);if(y)u={type:"barrel",barrel:y},d=new L(y.x,y.y+.68,y.z);else{let m=i.enemies?i.enemies.projectileHit(h,r+.22):null;m&&(u={type:"enemy",enemy:m},d=m.pos.clone())}}}}if(u){this._kill(t),i.onProjectileImpact(t,u,d.clone());break}}t.alive&&t.age>=(n.projectileLife??5)&&(this._kill(t),i.onProjectileImpact(t,{type:"timeout"},t.pos.clone())),t.group.visible&&t.group.position.copy(t.pos)}_updateGrenade(t,e,i){let n=t.def,r=n.radius??.15;t.fuse-=e,t.bounceCooldown=Math.max(0,t.bounceCooldown-e),t.vel.y-=n.projectileGravity*e,Kx(t.group.quaternion,t.spin,e);let a=t.vel.length()*e,o=Math.max(1,Math.min(9,Math.ceil(a/.3))),l=e/o,c=!1;for(let h=0;h<o&&!c;h++){for(t.pos.addScaledVector(t.vel,l),t.trailAcc+=l;t.trailAcc>=.045;)t.trailAcc-=.045,i.fx.grenadeTrail(t.pos);let u=t.pos;if(i.world.inCanal(u.x,u.z)&&u.y-r<=wt.water+.02){u.y=wt.water+r,this._kill(t),i.onProjectileImpact(t,{type:"water"},new L(u.x,wt.water+.04,u.z)),c=!0;break}let d=i.world.groundHeightAt(u.x,u.z);if(u.y-r<=d&&(u.y=d+r,t.vel.y<0)){let T=-t.vel.y;t.vel.y=T*n.bounce,t.vel.x*=.7,t.vel.z*=.7,t.vel.y<1.2&&(t.vel.y=0),T>2&&t.bounceCooldown<=0&&(t.bounceCooldown=.09,t.spin.multiplyScalar(.7),i.onProjectileBounce(u,n,T))}let f=ne.wall-.34,p=i.world.wallMinZ+.34,y=i.world.wallMaxZ-.34,m=!1;if(u.y<=1.45&&(Math.abs(u.x)>f&&(u.x=Math.sign(u.x)*f,t.vel.x=-Math.abs(t.vel.x)*n.bounce,m=!0),u.z>y?(u.z=y,t.vel.z=-Math.abs(t.vel.z)*n.bounce,m=!0):u.z<p&&(u.z=p,t.vel.z=Math.abs(t.vel.z)*n.bounce,m=!0)),m)t.bounceCooldown<=0&&(t.bounceCooldown=.09,i.onProjectileBounce(u,n,4));else if(i.world.outOfBounds(u,8,78)){this._kill(t),c=!0;break}let g=i.world.sphereHit(u,r+.02);if(g){this._kill(t),i.onProjectileImpact(t,{type:"block",block:g},u.clone()),c=!0;break}let _=i.enemies?i.enemies.projectileHit(u,r+.18):null;if(_){this._kill(t),i.onProjectileImpact(t,{type:"enemy",enemy:_},_.pos.clone()),c=!0;break}let w=i.world.carHit(u,r+.05);if(w){this._kill(t),i.onProjectileImpact(t,{type:"car",car:w},w.pos.clone()),c=!0;break}let v=i.world.barrelHit(u,r+.02);if(v){this._kill(t),i.onProjectileImpact(t,{type:"barrel",barrel:v},new L(v.x,v.y+.68,v.z)),c=!0;break}}!c&&t.alive&&t.fuse<=0&&(this._kill(t),i.onProjectileImpact(t,{type:"fuse"},t.pos.clone()),c=!0),t.alive&&t.group.position.copy(t.pos)}clear(){for(let t of this.rockets)this.group.remove(t.group);this.rockets.length=0}};var Ne=Ke.clamp,Jx=Ke.lerp,Re=new L,Vd=new L,XM=new L,qM=new L,mh={beam:new ae(.95,.42,18,18,1,!0),ring:new Xi(.9,1.25,40)};mh.ring.rotateX(-Math.PI/2);var Wd=new Xi(1.8,2.05,40);Wd.rotateX(-Math.PI/2);var El=class{constructor(t){this.game=t,this.scene=t.scene,this.world=t.world,this.fx=t.fx,this.audio=t.audio,this.player=t.player,this.time=0,this.elapsedRun=0,this.rand=ke(31337),this.group=new qt,this.group.name="enemies",this.scene.add(this.group),this.enemies=[],this.projectiles=[],this.pending=[],this.spawnTimer=ze.initialDelay,this.spawnCounter=0,this.nextId=1,this._buildShared()}_rr(t,e){return t+this.rand()*(e-t)}_buildShared(){this.unitBox=new Jt(1,1,1),this.eyeGeo=new yi(.115,12,10),this.podGeo=new ae(.14,.14,.38,12),this.podGeo.rotateZ(Math.PI/2),this.cannonGeo=new ae(.055,.07,.56,10),this.cannonGeo.rotateX(Math.PI/2),this.orbGeo=new yi(.19,12,10),this.cylGeo=new ae(1,1,1,12),this.cylGeo.rotateX(Math.PI/2),this.mats={body:new nt({color:2896441,roughness:.5,metalness:.5}),dark:new nt({color:1514014,roughness:.45,metalness:.55}),steel:new nt({color:9410719,roughness:.34,metalness:.7}),rotor:new nt({color:2106667,roughness:.5,metalness:.35}),armor:new nt({color:4870746,roughness:.55,metalness:.42}),tire:new nt({color:1184791,roughness:.85,metalness:.05}),glowWhite:new nt({color:16774880,emissive:16769702,emissiveIntensity:2.4,roughness:.3})},this.orbMats={},this.glowMats={};for(let t of Object.keys(ze.types)){let i=ze.types[t].projectileColor;this.orbMats[t]=new nt({color:2361600,emissive:i,emissiveIntensity:3.6,roughness:.3,metalness:.1}),this.glowMats[t]=new Qe({map:this.fx.glowTexture,color:i,blending:me,transparent:!0,opacity:.85,depthWrite:!1,fog:!1})}}_buildDroneMesh(t){let e=ze.types[t],i=t==="bomber",n=new qt;n.scale.setScalar(e.scale);let r=new nt({color:i?15751724:15905074,roughness:.45,metalness:.28,emissive:0,emissiveIntensity:0}),a=new nt({color:2754304,emissive:i?16726554:16734754,emissiveIntensity:3.2,roughness:.3}),{body:o,dark:l,steel:c,rotor:h}=this.mats,u=new qt;n.add(u);let d=(_,w,v,T,S,x,M,I,A=0,U=0,O=0)=>{let N=new ot(this.unitBox,w);return N.scale.set(v,T,S),N.position.set(x,M,I),N.rotation.set(A,U,O),N.castShadow=!0,_.add(N),N};d(u,o,i?.98:.76,i?.46:.34,i?1.08:.88,0,0,0),d(u,l,i?.8:.56,.1,i?.84:.6,0,i?.28:.2,.04),d(u,r,i?.86:.58,.09,.24,0,i?.33:.25,-.12),d(u,r,i?1.02:.8,.11,.2,0,.02,.26),d(u,r,.18,.3,.72,i?-.54:-.42,0,.08),d(u,r,.18,.3,.72,i?.54:.42,0,.08),d(u,r,.1,.36,.32,0,.28,.5,.35,0,0),d(u,l,.38,.2,.16,0,0,-.47);let f=new ot(this.eyeGeo,a);f.position.set(0,0,-.56),u.add(f);let p=new hi(new Qe({map:this.fx.glowTexture,color:i?16730658:16742954,blending:me,transparent:!0,opacity:.75,depthWrite:!1,fog:!1}));p.scale.setScalar(.62),p.position.set(0,0,-.62),u.add(p);for(let _ of i?[-.22,.22]:[0]){let w=new ot(this.cannonGeo,l);w.position.set(_,i?-.34:-.27,-.2),w.castShadow=!0,u.add(w),d(u,c,.11,.11,.12,_,i?-.34:-.27,-.5)}let y=[],m=i?[[-.62,-.02,.42],[.62,-.02,.42],[-.62,-.02,-.28],[.62,-.02,-.28]]:[[-.56,-.02,.2],[.56,-.02,.2]];for(let _=0;_<m.length;_++){let[w,v,T]=m[_],S=new ot(this.podGeo,l);S.position.set(w,v,T),S.castShadow=!0,u.add(S);let x=Math.sign(w);d(u,l,.28,.07,.12,x*(i?.42:.38),v+.02,T),d(u,c,.06,.2,.06,w,v+.14,T);let M=new qt;M.position.set(w,v+.27,T);let I=new ot(this.unitBox,h);I.scale.set(.66,.024,.085),I.castShadow=!0;let A=new ot(this.unitBox,h);A.scale.set(.085,.024,.66),A.castShadow=!0;let U=new ot(this.unitBox,c);U.scale.set(.13,.07,.13),M.add(I,A,U),u.add(M),y.push(M)}let g=new hi(new Qe({map:this.fx.glowTexture,color:16747066,blending:me,transparent:!0,opacity:.42,depthWrite:!1,fog:!1}));return g.scale.setScalar(1),g.position.set(0,-.45,.18),u.add(g),{root:n,tilt:u,accentMat:r,eyeMat:a,rotors:y,legs:[],eyeGlow:p,engineGlow:g}}_buildWalkerMesh(t){let e=ze.types[t],i=t==="brute",n=new qt;n.scale.setScalar(e.scale);let r=new nt({color:i?14964255:15119151,roughness:.5,metalness:.25,emissive:0,emissiveIntensity:0}),a=new nt({color:2754304,emissive:i?16726554:16760906,emissiveIntensity:3,roughness:.3}),{body:o,dark:l,steel:c,armor:h,tire:u}=this.mats,d=new qt;n.add(d);let f=(w,v,T,S,x,M,I,A,U=0,O=0,N=0)=>{let k=new ot(this.unitBox,v);return k.scale.set(T,S,x),k.position.set(M,I,A),k.rotation.set(U,O,N),k.castShadow=!0,w.add(k),k},p=(w,v,T,S,x,M,I)=>{let A=new ot(this.cylGeo,v);return A.scale.set(T,T,S),A.position.set(x,M,I),A.castShadow=!0,w.add(A),A},y=[],m;if(i){f(d,o,1.1,.52,.98,0,.22,0),f(d,h,1.25,.24,.86,0,.5,.04),f(d,r,.9,.1,.7,0,.65,.02),f(d,l,1.15,.22,.5,0,.08,.52),f(d,r,.28,.4,.9,-.62,.28,.02),f(d,r,.28,.4,.9,.62,.28,.02),f(d,l,.72,.28,.26,0,.38,-.5);for(let v of[-1,1]){let T=new ot(this.eyeGeo,a);T.scale.set(1.7,.85,.8),T.position.set(v*.22,.4,-.61),d.add(T)}m=new L(0,.4,-.66),f(d,h,.66,.34,.62,0,.76,.14),p(d,l,.18,1.25,0,.79,-.56),p(d,c,.23,.16,0,.79,-1.12),p(d,r,.2,.22,0,.79,-.46),f(d,r,.5,.08,.34,0,.96,.16);for(let v of[-1,1])f(d,l,.16,.5,.16,v*.34,.86,.56);let w=[[-.58,-.1,-.34],[.58,-.1,-.34],[-.58,-.1,.38],[.58,-.1,.38]];for(let v=0;v<4;v++){let[T,S,x]=w[v],M=new qt;M.position.set(T,S,x);let I=Math.sign(T);f(M,h,.34,.3,.44,I*.16,-.06,0,0,0,-I*.35),f(M,l,.26,.72,.3,I*.36,-.42,0,0,0,-I*.22),f(M,c,.4,.16,.62,I*.46,-.86,-.06),f(M,u,.46,.22,.7,I*.47,-1,-.06),f(M,r,.2,.16,.34,I*.3,-.3,-.16),d.add(M),y.push(M)}}else{f(d,o,.56,.5,.42,0,.1,0),f(d,h,.66,.2,.5,0,.28,.02),f(d,r,.6,.09,.44,0,.41,0),f(d,l,.38,.34,.2,0,.08,.29),f(d,l,.34,.24,.3,0,.58,-.05),f(d,h,.4,.08,.34,0,.72,-.02);let w=new ot(this.eyeGeo,a);w.scale.set(1.05,.72,.7),w.position.set(0,.6,-.22),d.add(w),f(d,r,.05,.3,.05,.16,.86,.04,0,0,-.12),m=new L(0,.6,-.28),f(d,h,.24,.26,.34,-.42,.22,-.02),f(d,h,.24,.26,.34,.42,.22,-.02),p(d,l,.085,.75,-.42,.16,-.38),p(d,c,.1,.14,-.42,.16,-.7),f(d,r,.14,.08,.32,-.42,.24,-.42),f(d,l,.16,.44,.18,.45,-.04,-.16,.35,0,0),f(d,c,.18,.16,.22,.47,-.24,-.32),f(d,l,.16,.44,.18,-.45,-.06,.12,-.3,0,0),f(d,l,.36,.18,.3,0,-.2,0);for(let v of[-1,1]){let T=new qt;T.position.set(v*.22,-.24,0),f(T,h,.2,.36,.24,0,-.17,-.03),f(T,l,.17,.4,.2,0,-.54,.02),f(T,c,.24,.12,.38,0,-.8,-.08),f(T,r,.21,.07,.24,0,-.37,.07),f(T,u,.26,.14,.42,0,-.87,-.08),d.add(T),y.push(T)}f(d,r,.3,.22,.12,0,.3,.28)}let g=new hi(new Qe({map:this.fx.glowTexture,color:i?16730658:16765530,blending:me,transparent:!0,opacity:.78,depthWrite:!1,fog:!1}));g.scale.setScalar(i?1.1:.6),g.position.copy(m),d.add(g);let _=new hi(new Qe({map:this.fx.glowTexture,color:i?16738858:16760906,blending:me,transparent:!0,opacity:.45,depthWrite:!1,fog:!1}));return _.scale.setScalar(i?1.3:.7),_.position.set(0,i?.95:.35,i?.7:.36),d.add(_),{root:n,tilt:d,accentMat:r,eyeMat:a,rotors:[],legs:y,eyeGlow:g,engineGlow:_}}_pickType(){let t=this.world.target.z,e=this.game.world.zMax-t,i=Ne((this.game.world.zMax-this.player.pos.z)/Math.max(1,e),0,1),n=[["scout",.45-.25*i],["trooper",.3-.05*i],["bomber",.18+.12*i],["brute",.07+.18*i]],r=this.rand();for(let[a,o]of n)if(r-=o,r<=0)return a;return"scout"}_pickSpawn(t,e=1){let i=ze.types[t],n=this.player,r=this.world.loadedChunkRange||{minZ:this.world.zMin,maxZ:this.world.zMax},a=Math.max(this.world.zMin+5,r.minZ+7),o=Math.min(this.world.zMax-5,r.maxZ-7),l=n.pos.x,c=n.pos.z;for(let d=0;d<34;d++){let f;this.rand()<.78?f=c-this._rr(16,46)*e:f=c+this._rr(-22,14);let p=Ne(l+this._rr(-40,40),-56,56);if(f=Ne(f,a,o),Math.hypot(p-l,f-c)<13||!this.world.isLoadedAt(p,f))continue;let y=this.world.groundHeightAt(p,f),m;if(i.ground){if(y<-.15||(m=y+i.centerH,Re.set(p,m,f),this.world.sphereHit(Re,i.radius+.5))||this.world.carHit(Re,i.radius+.4)||this.world.barrelHit(Re,i.radius)||Math.hypot(p-this.world.target.x,f-this.world.target.z)<14)continue}else if(m=y+i.hover+this._rr(-.6,1.8),Re.set(p,m,f),this.world.sphereHit(Re,i.radius+.6))continue;let g=!1;for(let _ of this.enemies)if(_.alive&&Math.hypot(p-_.pos.x,f-_.pos.z)<7){g=!0;break}if(!g){for(let _ of this.pending)if(Math.hypot(p-_.pos.x,f-_.pos.z)<7){g=!0;break}}if(!g)return{x:p,y:m,z:f,groundY:y}}let h=Ne(c-30,a,o),u=this.world.groundHeightAt(l,h);return i.ground?{x:l,y:u+i.centerH,z:h,groundY:u}:{x:l,y:Math.max(u,0)+i.hover+1,z:h,groundY:this.world.groundHeightAt(l,h)}}_queueSpawn(t,e,i){let n=ze.types[t],r=e.groundY??this.world.groundHeightAt(e.x,e.z),a=new qt;a.position.set(e.x,0,e.z);let o=new Ze({color:n.ground?16761418:16734754,transparent:!0,opacity:.2,blending:me,depthWrite:!1,side:$e,fog:!1}),l=n.ground?10:20,c=new ot(mh.beam,o);c.position.y=r+l*.45,c.scale.set(n.ground?.75:1,l/18,n.ground?.75:1),c.renderOrder=4,a.add(c);let h=new Ze({color:n.ground?16766826:16742954,transparent:!0,opacity:.95,blending:me,depthWrite:!1,side:$e,fog:!1}),u=new ot(mh.ring,h);u.position.y=r+.09,a.add(u);let d=h.clone(),f=new ot(Wd,d);f.position.y=r+.1,a.add(f);let p=new Qe({map:this.fx.glowTexture,color:n.ground?16766826:16742954,blending:me,transparent:!0,opacity:.9,depthWrite:!1,fog:!1}),y=new hi(p);y.position.set(0,e.y,0),y.scale.setScalar(n.ground?2.6:3.2),a.add(y),this.group.add(a);let m={typeId:t,pos:e.clone?e.clone():{...e},timer:i,total:i,group:a,beamMat:o,ring:u,ring2:f,ringMat:h,ring2Mat:d,glow:y,glowMat:p,groundY:r,ground:n.ground};return this.pending.push(m),this.game.onEnemySpawnWarning&&this.game.onEnemySpawnWarning(t,m.pos),this.audio.enemyAlert&&this.audio.enemyAlert(t==="brute"||t==="bomber"),m}_removePending(t,e){let i=this.pending[t];this.group.remove(i.group),i.beamMat.dispose(),i.ringMat.dispose(),i.ring2Mat.dispose(),i.glowMat.dispose(),this.pending.splice(t,1),e&&this._spawnEnemy(i.typeId,i.pos)&&this.audio.enemySpawn&&this.audio.enemySpawn(i.typeId==="brute"||i.typeId==="bomber")}_spawnEnemy(t,e=null){let i=ze.types[t];if(!i)return null;let n=e;if(!n&&(n=this._pickSpawn(t),!n))return null;let r=!!i.ground,a=r?this._buildWalkerMesh(t):this._buildDroneMesh(t),o=new L(n.x,n.y,n.z);a.root.position.copy(o),a.root.scale.setScalar(.01),this.group.add(a.root);let l={id:this.nextId++,typeId:t,spec:i,ground:r,root:a.root,tilt:a.tilt,accentMat:a.accentMat,eyeMat:a.eyeMat,rotors:a.rotors,legs:a.legs,eyeGlow:a.eyeGlow,engineGlow:a.engineGlow,pos:o,vel:new L,yaw:0,orbitAngle:this._rr(0,Math.PI*2),orbitDir:this.rand()>.5?1:-1,orbitSpeed:this._rr(.13,.22),prefDist:i.prefDist*this._rr(.88,1.14),phase:this._rr(0,Math.PI*2),hp:i.hp,maxHp:i.hp,radius:i.radius,alive:!0,spawning:!0,spawnT:0,spawnDur:r?.42:.48,flash:0,fireFlash:0,fireTimer:this._rr(2.2,4.4),score:i.score,walkPhase:this._rr(0,Math.PI*2),strafeDir:this.rand()>.5?1:-1,strafeTimer:this._rr(1.4,3),stuckT:0};return this.enemies.push(l),l}_despawnEnemy(t){t.alive&&(t.alive=!1,t.root.visible=!1)}reset(){for(let t of this.enemies)this.group.remove(t.root);for(let t of this.projectiles)this.group.remove(t.group);for(let t of this.pending)this.group.remove(t.group),t.beamMat.dispose(),t.ringMat.dispose(),t.ring2Mat.dispose(),t.glowMat.dispose();this.enemies.length=0,this.projectiles.length=0,this.pending.length=0,this.spawnCounter=0,this.nextId=1,this.time=0,this.elapsedRun=0,this.spawnTimer=ze.initialDelay;for(let t=0;t<ze.initial;t++){let e=t===1?"trooper":"scout",i=this._pickSpawn(e);i&&this._queueSpawn(e,i,.45+t*.85)}}get count(){let t=0;for(let e of this.enemies)e.alive&&t++;return t}projectileHit(t,e=.2){for(let i of this.enemies){if(!i.alive)continue;let n=i.radius*.95+e;if(i.pos.distanceToSquared(t)<=n*n)return i}return null}hitscanHit(t,e=.06){let i=null,n=1/0;for(let r of this.enemies){if(!r.alive)continue;let a=r.radius*.98+e,o=r.pos.distanceToSquared(t);o<=a*a&&o<n&&(n=o,i=r)}return i}nearestTarget(t,e=125,i=null,n=110){let r=null,a=1/0,o=Math.cos(n*Math.PI/360);for(let l of this.enemies){if(!l.alive)continue;Re.copy(l.pos).sub(t);let c=Re.length();if(c>e||c<.1||i&&(Re.multiplyScalar(1/c),i.dot(Re)<o))continue;let h=c-(l.typeId==="brute"?6:0);h<a&&(a=h,r=l)}return r}_killEnemy(t,e,i=null){if(!t.alive)return;t.alive=!1,t.root.visible=!1;let n=t.pos.clone(),r=t.spec,a=t.typeId==="bomber"||t.typeId==="brute",o=t.typeId==="brute"?1.7:t.typeId==="bomber"?1.35:t.ground?1.05:1;this.fx.debris.enemyBurst(i||n,o),this.audio.enemyDown(t.typeId==="brute"),e&&this.game.onEnemyKilled(t),this.game.enemyExplode(n,{radius:r.deathRadius??(a?3.2:2.3),blockDamage:r.deathBlockDamage??(a?78:50),playerDamage:r.deathPlayerDamage??(a?8:4),death:!0,color:r.color})}applyExplosion(t,e,i,n=1){let r=0,a=[];for(let o of this.enemies){if(!o.alive)continue;let l=Math.max(0,o.pos.distanceTo(t)-o.radius*.5);if(l>=e)continue;let c=i*Math.pow(1-l/e,1.05)*n;c<1||(o.hp-=c,o.flash=1,o.hp<=0&&a.push(o))}for(let o of a)o.alive&&(this._killEnemy(o,!0),r++);return{kills:r}}damageEnemy(t,e,i,n){if(!t.alive)return{hit:!1,killed:!1};t.hp-=e,t.flash=1;let r=t.ground?t.typeId==="brute"?.2:.8:t.typeId==="bomber"?.9:1.8;return t.vel.addScaledVector(i,r),this.fx.impactSparks(n,t.ground?"#ffd88a":"#ffd28a",1),t.hp<=0?(this._killEnemy(t,!0,n),{hit:!0,killed:!0}):{hit:!0,killed:!1}}_fire(t){let e=t.spec,i=this.player,n=t.typeId==="bomber"||t.typeId==="brute",r=i.pos.y+1.05,a=i.pos.x,o=i.pos.z,l=a-t.pos.x,c=r-t.pos.y,h=o-t.pos.z,u=Math.hypot(l,c,h)||1,d=t.pos.x+l/u*.55,f=t.ground?t.pos.y+(t.typeId==="brute"?.25:.18):t.pos.y-(n?.3:.22),p=t.pos.z+h/u*.55,y=u/e.shotSpeed*(t.ground?t.typeId==="brute"?.16:.32:n?.25:.45),m=a+i.vel.x*y,g=r+i.vel.y*y*.4-.1,_=o+i.vel.z*y,w=u*(n||t.ground?.05:.07);m+=this._rr(-1,1)*w,g+=this._rr(-.6,.6)*w,_+=this._rr(-1,1)*w;let v=m-d,T=g-f,S=_-p,x=Math.hypot(v,T,S)||1;v=v/x*e.shotSpeed,T=T/x*e.shotSpeed,S=S/x*e.shotSpeed;let M=new qt,I=new ot(this.orbGeo,this.orbMats[t.typeId]);I.scale.setScalar(n?1.35:t.typeId==="trooper"?.82:1),M.add(I);let A=new hi(this.glowMats[t.typeId]);A.scale.setScalar(n?2:t.typeId==="trooper"?1.1:1.45),M.add(A),M.position.set(d,f,p),M.scale.setScalar(n?1.3:t.typeId==="trooper"?.85:1),this.group.add(M),this.projectiles.push({group:M,pos:new L(d,f,p),vel:new L(v,T,S),typeId:t.typeId,spec:e,heavy:n,ground:t.ground,color:e.projectileColor,age:0,trailAcc:0,alive:!0,hitRadius:t.typeId==="brute"?.56:t.typeId==="trooper"?.32:n?.58:.44,directDamage:e.directPlayerDamage}),t.fireFlash=1,this.audio.enemyShot(n)}update(t){this.time+=t;let e=this.game,i=this.player,n=this.world,r=e.state==="playing";r&&(this.elapsedRun+=t);for(let c=this.pending.length-1;c>=0;c--){let h=this.pending[c];h.timer-=t;let u=Ne(1-h.timer/h.total,0,1),d=.55+Math.abs(Math.sin(this.time*10+c))*.45;if(h.beamMat.opacity=(.12+u*.24)*d,h.ringMat.opacity=.55+d*.4,h.ring2Mat.opacity=.35+(1-u)*.4,h.ring.scale.setScalar(.7+u*1.25),h.ring2.scale.setScalar(1.5-u*.75+Math.sin(this.time*6)*.06),h.glowMat.opacity=.65+d*.3,h.glow.scale.setScalar((h.ground?2.4:3)*(1+Math.sin(this.time*8)*.12)),Math.hypot(h.pos.x-i.pos.x,h.pos.z-i.pos.z)>150||!n.isLoadedAt(h.pos.x,h.pos.z)){this._removePending(c,!1);continue}h.timer<=0&&this._removePending(c,!0)}if(r&&e.state==="playing"&&(this.spawnTimer-=t,this.spawnTimer<=0)){if(this.count+this.pending.length<ze.maxAlive){let d=this._pickType(),f=this._pickSpawn(d);f&&(this._queueSpawn(d,f,ze.telegraphTime),this.spawnCounter++)}let h=Ne(this.elapsedRun/ze.spawnRampTime,0,1),u=Jx(ze.spawnMin,ze.spawnMax,h);this.spawnTimer=u*this._rr(.85,1.18)}let a=i.pos.x,o=i.pos.y,l=i.pos.z;for(let c of this.enemies){if(!c.alive)continue;let h=c.spec;if(!n.isLoadedAt(c.pos.x,c.pos.z)||Math.hypot(c.pos.x-a,c.pos.z-l)>165){this._despawnEnemy(c);continue}if(c.spawning){c.spawnT+=t;let u=Ne(c.spawnT/(c.spawnDur||.45),0,1),d=1-Math.pow(1-u,3);c.root.scale.setScalar(h.scale*Math.max(.02,d)),c.root.rotation.y=c.yaw+(1-u)*2.4,u>=1&&(c.spawning=!1,c.root.scale.setScalar(h.scale)),c.root.position.copy(c.pos),c.eyeMat.emissiveIntensity=3.2+(1-u)*9;continue}c.ground?this._updateGroundEnemy(c,t,r,a,o,l):this._updateAirEnemy(c,t,r,a,o,l)}this._updateProjectiles(t,r);for(let c=this.enemies.length-1;c>=0;c--){let h=this.enemies[c];h.alive||(this.group.remove(h.root),h.accentMat.dispose(),h.eyeMat.dispose(),this.enemies.splice(c,1))}}_updateAirEnemy(t,e,i,n,r,a){let o=t.spec,l=this.world,c=t.orbitAngle+this.time*t.orbitDir*t.orbitSpeed,h=Math.hypot(t.pos.x-n,t.pos.z-a),u=t.prefDist;h>t.prefDist*2.1&&(u*=.72),i||(u*=1.6);let d=Ne(n+Math.cos(c)*u,-63,63),f=Ne(a+Math.sin(c)*u,l.zMin+4,l.zMax-4),p=Ne(r+o.hover+Math.sin(this.time*1.4+t.phase)*.9,3,26);Re.set(d-t.pos.x,p-t.pos.y,f-t.pos.z);let y=Re.length();y>.001&&Re.divideScalar(y);let m=h>58?1.35:1;Vd.copy(Re).multiplyScalar(o.speed*m*Math.min(1,y/3.5+.18));let g=1-Math.exp(-1.9*e);t.vel.lerp(Vd,g),t.pos.addScaledVector(t.vel,e),t.pos.x=Ne(t.pos.x,-64,64),t.pos.z=Ne(t.pos.z,l.zMin+3,l.zMax-3),t.pos.y=Ne(t.pos.y,2.8,27);let w=Math.atan2(-(n-t.pos.x),-(a-t.pos.z))-t.yaw;for(;w>Math.PI;)w-=Math.PI*2;for(;w<-Math.PI;)w+=Math.PI*2;t.yaw+=w*(1-Math.exp(-5*e));let v=t.vel.x*-Math.sin(t.yaw)+t.vel.z*-Math.cos(t.yaw),T=t.vel.x*Math.cos(t.yaw)-t.vel.z*Math.sin(t.yaw);t.tilt.rotation.x+=(Ne(-v*.042,-.3,.3)-t.tilt.rotation.x)*(1-Math.exp(-6*e)),t.tilt.rotation.z+=(Ne(T*.05,-.3,.3)-t.tilt.rotation.z)*(1-Math.exp(-6*e)),t.tilt.position.y=Math.sin(this.time*2.2+t.phase)*.15;for(let S=0;S<t.rotors.length;S++)t.rotors[S].rotation.y+=e*(S%2===0?31:-29);t.flash=Math.max(0,t.flash-e*5.5),t.fireFlash=Math.max(0,t.fireFlash-e*8),t.accentMat.emissive.setRGB(1,.42,.12),t.accentMat.emissiveIntensity=t.flash*2.4,t.eyeMat.emissiveIntensity=3.2+t.fireFlash*9+Math.sin(this.time*6+t.phase)*.5,t.engineGlow.material.opacity=.36+Math.sin(this.time*9+t.phase)*.08+t.flash*.3,t.root.position.copy(t.pos),t.root.rotation.y=t.yaw,i&&this._maybeFire(t,e,n,r,a,82,3.5)}_updateGroundEnemy(t,e,i,n,r,a){let o=t.spec,l=this.world,c=n-t.pos.x,h=a-t.pos.z,u=Math.hypot(c,h)||1,d=c/u,f=h/u,p=0,y=0;if(u>t.prefDist*1.12?(p=d,y=f):u<t.prefDist*.62?(p=-d,y=-f):(t.strafeTimer-=e,t.strafeTimer<=0&&(t.strafeTimer=this._rr(1.6,3.2),this.rand()>.6&&(t.strafeDir*=-1)),p=-f*t.strafeDir,y=d*t.strafeDir),t.stuckT>.35){p=p*.4+d*.8,y=y*.4+f*.8;let Y=Math.hypot(p,y)||1;p/=Y,y/=Y}let m=o.speed,g=p*m,_=y*m,w=1-Math.exp(-(o.accel||8)*e);t.vel.x+=(g-t.vel.x)*w,t.vel.z+=(_-t.vel.z)*w;let v=t.pos.x+t.vel.x*e,T=t.pos.z+t.vel.z*e,S=l.groundHeightAt(v,T);Re.set(v,S+o.centerH*.75,T);let x=l.sphereHit(Re,o.radius*.82)||l.carHit(Re,o.radius*.6),M=v,I=T;if(x){let Y=l.groundHeightAt(v,t.pos.z);if(Re.set(v,Y+o.centerH*.75,t.pos.z),!l.sphereHit(Re,o.radius*.82)&&!l.carHit(Re,o.radius*.6))I=t.pos.z,t.vel.z=0,t.stuckT=Math.max(t.stuckT,.15);else{let tt=l.groundHeightAt(t.pos.x,T);Re.set(t.pos.x,tt+o.centerH*.75,T),!l.sphereHit(Re,o.radius*.82)&&!l.carHit(Re,o.radius*.6)?(M=t.pos.x,t.vel.x=0,t.stuckT=Math.max(t.stuckT,.15)):(x=!0,M=t.pos.x,I=t.pos.z,t.vel.x=0,t.vel.z=0,t.stuckT+=e*2,t.strafeDir*=-1)}}else t.stuckT=Math.max(0,t.stuckT-e);t.pos.x=Ne(M,-63,63),t.pos.z=Ne(I,l.zMin+3,l.zMax-3);let O=l.groundHeightAt(t.pos.x,t.pos.z)+o.centerH-t.pos.y,N=5.2*e;t.pos.y+=Ne(O,-N,N);let q=Math.atan2(-c,-h)-t.yaw;for(;q>Math.PI;)q-=Math.PI*2;for(;q<-Math.PI;)q+=Math.PI*2;t.yaw+=q*(1-Math.exp(-6*e));let $=Math.hypot(t.vel.x,t.vel.z),X=Ne($/Math.max(.1,o.speed),0,1);t.walkPhase+=e*(3.6+$*2.1);let et=t.legs.length;for(let Y=0;Y<et;Y++){let tt=t.legs[Y],lt=t.walkPhase+(Y%2===0?0:Math.PI)+(Y>=2?Math.PI*.5:0),pt=Math.sin(lt)*(t.typeId==="brute"?.32:.55)*X;tt.rotation.x=pt,t.typeId==="brute"&&(tt.position.y=-.1+Math.max(0,Math.cos(lt))*.07*X)}t.tilt.position.y=Math.sin(t.walkPhase*2)*.03*X,t.tilt.rotation.z=Math.sin(t.walkPhase)*.025*X,t.flash=Math.max(0,t.flash-e*5.5),t.fireFlash=Math.max(0,t.fireFlash-e*8),t.accentMat.emissive.setRGB(1,.4,.1),t.accentMat.emissiveIntensity=t.flash*2.4+.06,t.eyeMat.emissiveIntensity=3+t.fireFlash*9+Math.sin(this.time*6+t.phase)*.5,t.engineGlow.material.opacity=.34+Math.sin(this.time*8+t.phase)*.08+t.flash*.3,t.root.position.copy(t.pos),t.root.rotation.y=t.yaw+(t.stuckT>.5?Math.sin(this.time*7)*.08:0),i&&this._maybeFire(t,e,n,r,a,72,3.2)}_maybeFire(t,e,i,n,r,a,o){let l=t.spec;if(t.fireTimer-=e,t.fireTimer>0||t.spawning)return;let c=Math.hypot(i-t.pos.x,n+1-t.pos.y,r-t.pos.z);c<a&&c>o?(this._fire(t),t.fireTimer=this._rr(l.fireMin,l.fireMax)+.5):t.fireTimer=.45}_updateProjectiles(t,e){let i=this.game,n=this.player,r=this.world;for(let a of this.projectiles){if(!a.alive)continue;a.age+=t;let o=a.vel.length(),l=Math.max(1,Math.min(9,Math.ceil(o*t/.4))),c=t/l,h=!1;for(let u=0;u<l&&!h;u++){for(a.pos.addScaledVector(a.vel,c),a.trailAcc+=c;a.trailAcc>=.03;)a.trailAcc-=.03,this.fx.enemyTrail(a.pos,a.heavy?"#ff5a2a":a.ground?"#ffd45a":"#ff9a3a");if(e){let p=n.pos.x,y=n.pos.y+1,m=n.pos.z,g=a.pos.x-p,_=a.pos.y-y,w=a.pos.z-m,v=a.hitRadius+.4;if(g*g+_*_+w*w<=v*v){a.alive=!1,a.group.visible=!1,i.hurtPlayer(a.directDamage,a.pos,4.2,.55),i.state==="playing"&&i.enemyExplode(a.pos.clone(),{radius:a.spec.shotRadius*.8,blockDamage:a.spec.shotBlockDamage,playerDamage:a.spec.shotPlayerDamage*.65,color:a.color}),h=!0;break}}let d=!1,f=!1;if(r.inCanal(a.pos.x,a.pos.z)&&a.pos.y<=wt.water+.08)a.pos.y=wt.water+.04,d=!0,f=!0;else if(a.pos.y<=r.groundHeightAt(a.pos.x,a.pos.z)+.06)a.pos.y=r.groundHeightAt(a.pos.x,a.pos.z)+.06,d=!0;else if(r.outOfBounds(a.pos,8,78)){a.alive=!1,a.group.visible=!1,h=!0;break}else r.hitsPerimeter(a.pos,.34,1.45)?(a.pos.x=Ne(a.pos.x,-(ne.wall-.35),ne.wall-.35),a.pos.z=Ne(a.pos.z,r.wallMinZ+.35,r.wallMaxZ-.35),d=!0):(r.sphereHit(a.pos,a.heavy?.28:.2)||r.carHit(a.pos,a.heavy?.35:.25)||r.barrelHit(a.pos,a.heavy?.32:.22))&&(d=!0);if(d){a.alive=!1,a.group.visible=!1,f&&this.fx.waterSplash(a.pos.clone(),1.1),i.enemyExplode(a.pos.clone(),{radius:a.spec.shotRadius,blockDamage:a.spec.shotBlockDamage,playerDamage:a.spec.shotPlayerDamage,color:a.color}),h=!0;break}}!h&&a.alive&&a.age>9&&(a.alive=!1,a.group.visible=!1),a.alive&&a.group.position.copy(a.pos)}for(let a=this.projectiles.length-1;a>=0;a--)this.projectiles[a].alive||(this.group.remove(this.projectiles[a].group),this.projectiles.splice(a,1))}clearProjectiles(){for(let t of this.projectiles)this.group.remove(t.group);this.projectiles.length=0}};var zt=s=>document.getElementById(s);function ia(s,t=!1){let e=Math.max(0,s),i=Math.floor(e/60),n=Math.floor(e%60),r=`${String(i).padStart(2,"0")}:${String(n).padStart(2,"0")}`;return t?`${r}.${Math.floor(e%1*10)}`:r}function cs(s){return Math.max(0,Math.round(s)).toLocaleString("en-US")}var Tl=class{constructor(){if(this.app=zt("app"),this.overlays={menu:zt("overlay-menu"),pause:zt("overlay-pause"),victory:zt("overlay-victory"),defeat:zt("overlay-defeat")},this.toasts=zt("toasts"),this.toastTimers=new Set,this.pct=zt("progress-pct"),this.progressCount=zt("progress-count"),this.progressFill=zt("progress-fill"),this.progressBar=zt("progress-bar"),this.score=zt("stat-score"),this.time=zt("stat-time"),this.chainChip=zt("chain-chip"),this.chainFill=zt("chain-fill"),this.crosshair=zt("crosshair"),this.reloadRing=zt("ch-reload-ring"),this.hitmark=zt("ch-hitmark"),this.healthPanel=zt("health-panel"),this.healthNum=zt("health-num"),this.healthTag=zt("health-tag"),this.healthFill=zt("health-fill"),this.healthBar=zt("health-bar"),this.brandSub=zt("brand-sub"),this.weaponPanel=zt("weapon-panel"),this.weaponName=zt("weapon-name"),this.ammoCount=zt("ammo-count"),this.ammoMax=zt("ammo-max"),this.ammoPips=zt("ammo-pips"),this.ammoStatus=zt("ammo-status"),this.damageEl=zt("damage-vignette"),this.flashEl=zt("flash"),this.fallbackHint=zt("fallback-hint"),this.menuBest=zt("menu-best"),this.pauseScore=zt("pause-score"),this.pauseTime=zt("pause-time"),this.pauseProgress=zt("pause-progress"),this.victorySub=zt("victory-sub"),this.victoryScore=zt("victory-score"),this.victoryTime=zt("victory-time"),this.victoryChain=zt("victory-chain"),this.victoryBlocks=zt("victory-blocks"),this.victoryNewBest=zt("victory-newbest"),this.victoryRank=zt("victory-rank"),this.victoryRankLabel=zt("victory-rank-label"),this.rankBadge=zt("rank-badge"),this.defeatScore=zt("defeat-score"),this.defeatTime=zt("defeat-time"),this.defeatProgress=zt("defeat-progress"),this.defeatChain=zt("defeat-chain"),this.pips=[],this.currentWeaponId=null,this.weaponSlots=zt("weapon-slots"),this.slotEls={},this.weaponSlots)for(let t of ii){let e=Js[t],i=document.createElement("span");i.className="wslot",i.dataset.weapon=t;let n=document.createElement("b");n.textContent=String(e.slot),i.appendChild(n),i.appendChild(document.createTextNode(e.short)),this.weaponSlots.appendChild(i),this.slotEls[t]=i}this._ensureWeapon(Js.rocket),this.lastScore=0,this.bumpTimer=null,this.lastHealth=100}_ensureWeapon(t){if(this.currentWeaponId!==t.id){this.currentWeaponId=t.id,this.weaponName&&(this.weaponName.textContent=t.name),this.ammoMax&&(this.ammoMax.textContent=String(t.magSize)),this.ammoPips.innerHTML="",this.pips=[],this.weaponPanel.classList.remove("ticks","shells"),t.display==="ticks"?this.weaponPanel.classList.add("ticks"):t.display==="shells"&&this.weaponPanel.classList.add("shells");for(let e=0;e<t.magSize;e++){let i=document.createElement("span");i.className="pip",this.ammoPips.appendChild(i),this.pips.push(i)}for(let[e,i]of Object.entries(this.slotEls))i.classList.toggle("active",e===t.id)}}setState(t){this.app.dataset.state=t}showOverlay(t){for(let[e,i]of Object.entries(this.overlays))i.classList.toggle("active",e===t)}resetRun(){this.lastScore=0,this.lastHealth=100,this.toasts.innerHTML="";for(let t of this.toastTimers)clearTimeout(t);this.toastTimers.clear(),this.score.textContent="0",this.time.textContent="00:00",this.healthNum.textContent="100",this.healthTag&&(this.healthTag.textContent="STABLE"),this.healthFill.style.width="100%",this.healthBar.setAttribute("aria-valuenow","100"),this.healthPanel.classList.remove("low","hurt","regen"),this.currentWeaponId=null,this.weaponPanel.classList.remove("reloading","empty"),this.ammoStatus.textContent="READY",this.crosshair.classList.remove("reloading","aiming"),this.reloadRing.style.setProperty("--p","0deg"),this.chainChip.classList.remove("on"),this.chainChip.textContent="CHAIN \xD71",this.chainFill.style.width="0%",this.damageEl.style.opacity="0",this.flashEl.style.opacity="0",this.fallbackHint.classList.remove("show"),this.hitmark.classList.remove("show")}update(t){let{world:e,launcher:i,player:n}=t,r=t.getRouteInfo(),a=r.progress,o=Math.floor(a*100+1e-6);this.pct.textContent=`${o}%`,this.progressCount.textContent=`${Math.round(r.dist)}m TO EXTRACTION`,this.progressFill.style.width=`${(a*100).toFixed(2)}%`,this.progressBar.setAttribute("aria-valuenow",String(o)),this.brandSub&&(this.brandSub.textContent=`DISTRICT ${r.chunk}/${r.chunks} // ${r.district}`);let l=cs(t.score);this.score.textContent!==l&&(this.score.textContent=l,t.score>this.lastScore&&this.lastScore>=0&&(this.score.classList.remove("bump"),this.score.offsetWidth,this.score.classList.add("bump")),this.lastScore=t.score),this.time.textContent=ia(t.elapsed);let c=Math.max(1,Math.min(ls,t.chainCount||1)),h=t.chainTimer>0&&t.chainCount>=2;this.chainChip.textContent=`CHAIN \xD7${h?c:1}`,this.chainChip.classList.toggle("on",h),this.chainFill.style.width=`${Math.max(0,Math.min(1,t.chainTimer/Qr))*100}%`;let u=Math.max(0,Math.round(n.health));this.healthNum.textContent=String(u),this.healthFill.style.width=`${Math.max(0,Math.min(100,n.health/100*100))}%`,this.healthBar.setAttribute("aria-valuenow",String(u)),this.healthPanel.classList.toggle("low",u<=34),this.healthPanel.classList.toggle("regen",!!n.regenerating),this.healthTag&&(n.health>=99.95?this.healthTag.textContent="STABLE":n.regenerating?this.healthTag.textContent="REGENERATING":n.dead?this.healthTag.textContent="DOWN":this.healthTag.textContent=`REGEN ${Math.max(0,n.regenDelay).toFixed(1)}s`);let d=i.def;this._ensureWeapon(d),this.ammoCount.textContent=String(i.ammo);for(let p=0;p<this.pips.length;p++)this.pips[p].classList.toggle("spent",p>=i.ammo);this.weaponPanel.classList.toggle("reloading",i.reloading),this.weaponPanel.classList.toggle("empty",!i.reloading&&i.ammo===0);let f=d.reloadLabel||"LOADING";this.ammoStatus.textContent=i.reloading?`${f} ${Math.round(i.reloadProgress*100)}%`:i.ammo===0?"EMPTY":"READY",this.crosshair.classList.toggle("reloading",i.reloading),this.crosshair.classList.toggle("aiming",!!n.aiming),this.reloadRing.style.setProperty("--p",`${(i.reloadProgress*360).toFixed(1)}deg`)}setOverlayFx(t,e){this.damageEl.style.opacity=Math.max(0,Math.min(1,t)).toFixed(3),this.flashEl.style.opacity=Math.max(0,Math.min(1,e)).toFixed(3)}setFallbackHint(t){this.fallbackHint.classList.toggle("show",!!t)}healthHit(){this.healthPanel.classList.remove("hurt"),this.healthPanel.offsetWidth,this.healthPanel.classList.add("hurt")}toast({site:t,sub:e,points:i,pointsSuffix:n=""}){for(;this.toasts.children.length>=4;)this.toasts.firstElementChild.remove();let r=document.createElement("div");r.className="toast";let a=document.createElement("div");a.className="toast-top";let o=document.createElement("span");if(o.className="toast-site",o.textContent=t,a.appendChild(o),i!=null){let u=document.createElement("span");u.className="toast-pts",u.textContent=`+${cs(i)}${n}`,a.appendChild(u)}let l=document.createElement("div");if(l.className="toast-sub",Array.isArray(e))for(let u of e){let d=document.createElement("span");u.hot&&(d.className="hot"),d.textContent=u.text,l.appendChild(d)}else l.textContent=e||"";r.append(a,l),this.toasts.appendChild(r);let c=setTimeout(()=>{r.classList.add("out"),this.toastTimers.delete(c)},2500),h=setTimeout(()=>{r.remove(),this.toastTimers.delete(h)},2820);this.toastTimers.add(c),this.toastTimers.add(h)}hitmarker(t=!1){this.hitmark.classList.remove("show"),this.hitmark.classList.toggle("kill",!!t),this.hitmark.offsetWidth,this.hitmark.classList.add("show")}setBest(t){if(!t){this.menuBest.textContent="NO RECORD YET \u2014 SET THE BAR";return}this.menuBest.innerHTML=`<b>${cs(t.score)} PTS</b> \xB7 ${ia(t.time,!0)} \xB7 RANK ${t.rank||"\u2014"}`}openPause(t){this.pauseScore.textContent=cs(t.score),this.pauseTime.textContent=ia(t.elapsed),this.pauseProgress.textContent=`${Math.floor(t.getRouteInfo().progress*100+1e-6)}%`,this.showOverlay("pause")}openVictory(t){let{score:e,time:i,chain:n,destroyed:r,rank:a,rankLabel:o,isNewBest:l}=t;this.victoryScore.textContent=cs(e),this.victoryTime.textContent=ia(i,!0),this.victoryChain.textContent=`\xD7${Math.max(1,n)}`,this.victoryBlocks.textContent=cs(r||0),this.victoryNewBest.hidden=!l,this.victoryRank.textContent=a,this.victoryRankLabel.textContent=o,this.rankBadge.classList.remove("rank-S","rank-A","rank-B","rank-C"),this.rankBadge.classList.add(`rank-${a}`);let c={S:"Through five districts, past every walker and straight into the Core. Barely a scratch \u2014 frighteningly clean.",A:"Extraction secured with room to spare. The district behind you will need a new skyline.",B:"You made it to the Core alive. The city behind you is a lot flatter than it used to be.",C:"Bruised, charred, and standing in the extraction zone. A finish is a finish."};this.victorySub.textContent=c[a]||c.A,this.showOverlay("victory")}openDefeat(t){let{score:e,time:i,progress:n,chain:r}=t;this.defeatScore.textContent=cs(e),this.defeatTime.textContent=ia(i,!0),this.defeatProgress.textContent=`${Math.floor(n*100+1e-6)}%`,this.defeatChain.textContent=`\xD7${Math.max(1,r)}`,this.showOverlay("defeat")}};var gh=s=>document.getElementById(s),qn=Ke.clamp,xi=new L,tr=new L,er=new L,ir=new L,nr=new L,hs=new L,jx=new L,Al=new L,h1=new L,Qx=new L(0,1,0),ty={S:"Ghost of the Core",A:"Clean Extraction",B:"Hard Passage",C:"Scorched Survivor"},Rl=class{constructor(){this.canvas=gh("game"),this.app=gh("app");try{this.renderer=new hl({canvas:this.canvas,antialias:!0,powerPreference:"high-performance",stencil:!1})}catch(i){throw this.fatal("WebGL is not available in this browser. Try enabling hardware acceleration or using a recent desktop browser."),i}this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),this.renderer.setSize(window.innerWidth,window.innerHeight,!1),this.renderer.shadowMap.enabled=!0,this.renderer.shadowMap.type=is,this.renderer.toneMapping=Br,this.renderer.toneMappingExposure=1.02,this.renderer.outputColorSpace=je,this.scene=new br,this.scene.fog=new Sr(13033200,110,330),this.camera=new li(Ae.fovHip,window.innerWidth/window.innerHeight,.03,960),this.scene.add(this.camera);let t=Ld();this.audio=new pl,this.hud=new Tl,this.fx=new gl(this.scene,t),this.world=new _l(this.scene,this.renderer,this.fx,this.audio),this.player=new vl(this.camera,this.world,this.audio),this.launcher=new bl(this.camera,t),this.rockets=new wl(this.scene,t),this.input=new Ml(this.canvas),this.enemies=new El(this);let e=new ae(1,1,1,8,1,!0);e.translate(0,.5,0),this.beamCoreMat=new Ze({color:15269887,transparent:!0,opacity:1,blending:me,depthWrite:!1,fog:!1,toneMapped:!1}),this.beamGlowMat=new Ze({color:2414591,transparent:!0,opacity:.55,blending:me,depthWrite:!1,fog:!1,toneMapped:!1}),this.beamCore=new ot(e,this.beamCoreMat),this.beamGlow=new ot(e,this.beamGlowMat),this.beamCore.frustumCulled=!1,this.beamGlow.frustumCulled=!1,this.beamCore.visible=!1,this.beamGlow.visible=!1,this.beamCore.renderOrder=25,this.beamGlow.renderOrder=24,this.scene.add(this.beamCore,this.beamGlow),this.beamT=0,this.laserSoundT=-1,this.delayedBlasts=[],this.state="menu",this.locked=!1,this.fallback=!1,this.resuming=!1,this.expectingUnlock=!1,this.lockTimeout=null,this.menuTime=0,this.elapsed=0,this.finishTime=0,this.score=0,this.chainCount=0,this.chainTimer=0,this.maxChain=1,this.clearTimer=0,this.deathTimer=0,this.fov=Ae.fovHip,this.damageFlash=0,this.screenFlash=0,this.bufferHeight=900,this.best=this.loadBest(),this.lastTs=performance.now(),this._bindUI(),this._bindPointerLock(),this._resize(),window.addEventListener("resize",()=>this._resize()),this.state="menu",this.resetRun(),this.state="menu",this.hud.setState("menu"),this.hud.showOverlay("menu"),this.hud.setBest(this.best),this.launcher.setVisible(!1),this.updateMenu(0),this._installDebugApi(),this._frame=this._frame.bind(this),requestAnimationFrame(this._frame)}fatal(t){let e=document.createElement("div");e.style.cssText="position:fixed;inset:0;z-index:99;display:grid;place-items:center;padding:32px;background:#07080b;text-align:center;font-family:monospace;line-height:1.6;color:#f3ecdf",e.textContent=t,document.body.appendChild(e)}_bindUI(){let t=(e,i)=>{let n=gh(e);n&&n.addEventListener("click",r=>{r.preventDefault(),this.audio.resume(),this.audio.uiClick(),document.activeElement&&document.activeElement.blur&&document.activeElement.blur(),i()})};t("btn-start",()=>this.startNewRun()),t("btn-resume",()=>this.resumeRun()),t("btn-restart-pause",()=>this.startNewRun()),t("btn-title-pause",()=>this.goToMenu()),t("btn-restart-win",()=>this.startNewRun()),t("btn-title-win",()=>this.goToMenu()),t("btn-restart-lose",()=>this.startNewRun()),t("btn-title-lose",()=>this.goToMenu())}_bindPointerLock(){document.addEventListener("pointerlockchange",()=>{if(document.pointerLockElement===this.canvas){this.state==="starting"||this.state==="paused"&&this.resuming?this.enterPlaying(!0):this.state==="playing"&&this.fallback&&(this.fallback=!1,this.locked=!0,this.input.fallbackLook=!1,this.input.reset(),this.hud.setFallbackHint(!1));return}this.state==="playing"&&!this.expectingUnlock&&this.pauseRun()}),document.addEventListener("pointerlockerror",()=>{(this.state==="starting"||this.state==="paused"&&this.resuming)&&this.enterPlayingFallback()})}_clearLockTimeout(){this.lockTimeout&&(clearTimeout(this.lockTimeout),this.lockTimeout=null)}_requestPointerLock(){this._clearLockTimeout(),this.lockTimeout=setTimeout(()=>{this.lockTimeout=null,(this.state==="starting"||this.state==="paused"&&this.resuming)&&this.enterPlayingFallback()},600);try{let t=this.canvas.requestPointerLock();t&&typeof t.catch=="function"&&t.catch(()=>{(this.state==="starting"||this.state==="paused"&&this.resuming)&&this.enterPlayingFallback()})}catch{this.enterPlayingFallback()}}_releasePointerLock(){if(this._clearLockTimeout(),this.expectingUnlock=!0,this.locked=!1,document.pointerLockElement===this.canvas)try{document.exitPointerLock()}catch{}setTimeout(()=>{this.expectingUnlock=!1},140)}_resize(){let t=Math.max(1,window.innerWidth),e=Math.max(1,window.innerHeight);this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)),this.renderer.setSize(t,e,!1),this.camera.aspect=t/e,this.camera.updateProjectionMatrix();let i=this.renderer.getDrawingBufferSize(new Ft);this.bufferHeight=i.y}loadBest(){try{let t=localStorage.getItem(rh);if(!t)return null;let e=JSON.parse(t);return!e||typeof e.score!="number"||typeof e.time!="number"?null:e}catch{return null}}saveBest(t){try{localStorage.setItem(rh,JSON.stringify(t))}catch{}}resetRun(){this.world.reset(),this.player.reset(),this.launcher.reset(),this.rockets.clear(),this.fx.clear(),this.input.reset(),this.input.fallbackLook=!1,this.hud.resetRun(),this.hud.setOverlayFx(0,0),this.enemies.reset(),this.elapsed=0,this.finishTime=0,this.score=0,this.chainCount=0,this.chainTimer=0,this.maxChain=1,this.clearTimer=0,this.deathTimer=0,this.damageFlash=0,this.screenFlash=0,this.delayedBlasts.length=0,this.beamT=0,this.laserSoundT=-1,this.hideLaserBeam(),this.fov=Ae.fovHip,this.camera.fov=this.fov,this.camera.updateProjectionMatrix(),this.player.aiming=!1,this.world.updateShadowFocus(ve.spawn.x,ve.spawn.z)}startNewRun(){this._clearLockTimeout(),this.audio.resume(),this.resetRun(),this.state="starting",this.resuming=!1,this.fallback=!1,this.locked=!1,this.hud.setState("starting"),this.hud.showOverlay(null),this.player.syncCamera(),this.launcher.setVisible(!0),this.camera.fov=Ae.fovHip,this.camera.updateProjectionMatrix(),this._requestPointerLock()}resumeRun(){this.state==="paused"&&(this.audio.resume(),this.resuming=!0,this._requestPointerLock())}pauseRun(){this.state==="playing"&&(this.state="paused",this.player.aiming=!1,this.fallback=!1,this.input.fallbackLook=!1,this.input.reset(),this.beamT=0,this.hideLaserBeam(),this._releasePointerLock(),this.hud.setFallbackHint(!1),this.hud.openPause(this),this.hud.setState("paused"))}goToMenu(){["paused","victory","defeat"].includes(this.state)&&(this._clearLockTimeout(),this.locked=!1,this.fallback=!1,this.resuming=!1,this._releasePointerLock(),this.resetRun(),this.state="menu",this.menuTime=0,this.hud.setState("menu"),this.hud.showOverlay("menu"),this.hud.setBest(this.best),this.launcher.setVisible(!1),this.updateMenu(0))}enterPlaying(t){this._clearLockTimeout(),this.state="playing",this.locked=!!t,this.fallback=!t,this.resuming=!1,this.input.fallbackLook=!t,this.input.reset(),this.lastTs=performance.now(),this.hud.setState("playing"),this.hud.showOverlay(null),this.launcher.setVisible(!0),this.hud.setFallbackHint(!t),this.audio.resume(),this.player.syncCamera(),this.hud.update(this)}enterPlayingFallback(){this.enterPlaying(!1)}getRouteInfo(){let t=this.world.target,e=ve.spawn.z,i=Math.max(1,e-t.z),n=qn((e-this.player.pos.z)/i,0,1),r=Math.hypot(this.player.pos.x-t.x,this.player.pos.z-t.z);return{progress:n,dist:r,district:this.world.districtNameAt(this.player.pos.z),chunk:this.world.chunkIndexAtZ(this.player.pos.z)+1,chunks:ei}}hideLaserBeam(){this.beamCore.visible=!1,this.beamGlow.visible=!1}_setLaserBeam(t,e){Al.copy(e).sub(t);let i=Al.length();if(i<.15){this.hideLaserBeam();return}Al.divideScalar(i);let n=new Oe().setFromUnitVectors(Qx,Al);this.beamCore.position.copy(t),this.beamCore.quaternion.copy(n),this.beamCore.scale.set(.05,i,.05),this.beamGlow.position.copy(t),this.beamGlow.quaternion.copy(n),this.beamGlow.scale.set(.21,i,.21),this.beamCore.visible=!0,this.beamGlow.visible=!0,this.beamT=.09,this.beamCoreMat.opacity=1,this.beamGlowMat.opacity=.55}_updateLaserBeam(t){if(this.beamT>0){this.beamT=Math.max(0,this.beamT-t);let e=qn(this.beamT/.09,0,1);this.beamCoreMat.opacity=1*e,this.beamGlowMat.opacity=.55*e,this.beamT<=0&&this.hideLaserBeam()}}selectWeapon(t){return this.state!=="playing"||!this.launcher.select(t)?!1:(this.audio.weaponSwitch(),this.hud.update(this),!0)}cycleWeapon(t){if(this.state!=="playing")return!1;let e=ii.indexOf(this.launcher.current),i=ii[(e+t+ii.length)%ii.length];return this.selectWeapon(i)}tryReload(){if(this.state!=="playing")return!1;let t=this.launcher.def;return this.launcher.startReload()?(this.audio.reload(t.reloadTime),!0):!1}tryFire(){if(this.state!=="playing"||this.launcher.reloading||!this.launcher.canFire())return!1;let t=this.launcher.def;if(!this.launcher.fire())return!1;if(t.kind==="hitscan")this._fireNailer(t);else if(t.kind==="laser")this._fireLaser(t);else{let e=t.kind==="grenade",i=t.kind==="seeker";e?this.audio.grenadeLaunch():i?this.audio.seekerLaunch():this.audio.fire(),this.player.kick(t.kickPitch+Math.random()*.007,(Math.random()-.5)*.007),this.player.addShake(t.kickShake),this.camera.updateMatrixWorld(!0),this.camera.getWorldDirection(xi),tr.setFromMatrixColumn(this.camera.matrixWorld,0).normalize(),er.setFromMatrixColumn(this.camera.matrixWorld,1).normalize(),ir.copy(this.camera.position).addScaledVector(xi,e?.45:.55).addScaledVector(tr,.075).addScaledVector(er,-.06),this.rockets.spawn(ir,xi,t),this.launcher.getMuzzleWorld(hs),this.fx.muzzle(hs,xi)}return this.launcher.reloading&&this.audio.reload(t.reloadTime),this.hud.update(this),!0}_fireNailer(t){this.audio.nailShot(),this.camera.updateMatrixWorld(!0),this.camera.getWorldDirection(xi),tr.setFromMatrixColumn(this.camera.matrixWorld,0).normalize(),er.setFromMatrixColumn(this.camera.matrixWorld,1).normalize();let e=(Math.random()-.5)*2*t.spread,i=(Math.random()-.5)*2*t.spread;xi.addScaledVector(tr,e).addScaledVector(er,i).normalize(),ir.copy(this.camera.position),this.player.kick(t.kickPitch+Math.random()*.0028,(Math.random()-.5)*.0045),this.player.addShake(t.kickShake+Math.random()*.025);let n=this._castHitscan(ir,xi,t.range);this._onHitscanHit(n,t),this.launcher.getMuzzleWorld(hs),this.fx.impactSparks(hs,"#ffe0a0",.5),this.fx.tracer(hs,n.point),this.launcher.reloading&&this.audio.reload(t.reloadTime)}_fireLaser(t){this.elapsed-this.laserSoundT>.085&&(this.audio.laserShot(),this.laserSoundT=this.elapsed),this.camera.updateMatrixWorld(!0),this.camera.getWorldDirection(xi),tr.setFromMatrixColumn(this.camera.matrixWorld,0).normalize(),er.setFromMatrixColumn(this.camera.matrixWorld,1).normalize();let e=(Math.random()-.5)*2*t.spread,i=(Math.random()-.5)*2*t.spread;xi.addScaledVector(tr,e).addScaledVector(er,i).normalize(),ir.copy(this.camera.position),this.player.kick(t.kickPitch,(Math.random()-.5)*.0012),this.player.addShake(t.kickShake+Math.random()*.008);let n=this._castHitscan(ir,xi,t.range);this._onHitscanHit(n,t,!0),this.launcher.getMuzzleWorld(hs),this._setLaserBeam(hs,n.point),n.type!=="none"&&n.type!=="water"&&this.fx.impactSparks(n.point,"#8df7ff",.4)}_castHitscan(t,e,i){let r=0,a=jx;for(;r<i;){if(r=Math.min(i,r+.28),a.copy(t).addScaledVector(e,r),this.world.outOfBounds(a,8,85))return{type:"none",point:a.clone(),distance:r};if(this.world.inCanal(a.x,a.z)&&a.y<=wt.water+.03)return a.y=wt.water+.03,{type:"water",point:a.clone(),distance:r};let o=this.world.groundHeightAt(a.x,a.z);if(a.y<=o+.02)return a.y=o+.02,{type:"ground",point:a.clone(),distance:r};if(this.world.hitsPerimeter(a,.32,1.45))return a.x=qn(a.x,-(ne.wall-.34),ne.wall-.34),a.z=qn(a.z,this.world.wallMinZ+.34,this.world.wallMaxZ-.34),{type:"wall",point:a.clone(),distance:r};let l=this.world.blockAtPoint(a);if(l)return{type:"block",point:a.clone(),block:l,distance:r};let c=this.enemies.hitscanHit(a,.08);if(c)return{type:"enemy",point:a.clone(),enemy:c,distance:r};let h=this.world.carHit(a,.07);if(h)return{type:"car",point:a.clone(),car:h,distance:r};let u=this.world.barrelHit(a,.07);if(u)return{type:"barrel",point:a.clone(),barrel:u,distance:r}}return{type:"none",point:t.clone().addScaledVector(e,i),distance:i}}_onHitscanHit(t,e,i=!1){let n=t.point;switch(t.type){case"block":{let r=this.world.applyBulletDamage(t.block,e.damageBlock,n,xi);if(r&&r.destroyed){this.chainTimer>0?this.chainCount=Math.min(ls,Math.max(1,this.chainCount)+1):this.chainCount=1,this.chainTimer=Qr,this.chainCount>this.maxChain&&(this.maxChain=this.chainCount);let a=Math.min(ls,this.chainCount),o=r.baseScore*a;this.score+=o;let l=this._topSite(r.sites)||"BLOCK",c=[{text:`${r.destroyedCount} BLOCK${r.destroyedCount===1?"":"S"} DOWN${r.collapsed>0?` \xB7 ${r.collapsed} COLLAPSED`:""}`}];a>1&&c.push({text:` \xB7 CHAIN \xD7${a}`,hot:!0}),this.hud.toast({site:l,sub:c,points:o}),this.hud.hitmarker(!0),this.player.addShake(Math.min(.75,.12+r.collapsed/100))}break}case"enemy":{let r=this.enemies.damageEnemy(t.enemy,e.damageEnemy,xi,n);r.hit&&this.hud.hitmarker(r.killed);break}case"car":{let r=this.world.cars.applyBulletDamage(t.car,e.damageCar,n,xi);r.hit&&(this.hud.hitmarker(r.armed),r.armed&&this.audio.armBarrel());break}case"barrel":{let r=this.world.damageBarrel(t.barrel,e.damageBarrel);r.hit&&(this.hud.hitmarker(r.armed),r.armed&&this.audio.armBarrel());break}case"water":(!i||Math.random()<.3)&&this.fx.waterSplash(n,.42);break;case"ground":case"wall":(!i||Math.random()<.45)&&this.fx.dustPuff(n,.42);break;default:break}}onProjectileImpact(t,e,i){if(!["playing","cleared","dying"].includes(this.state)||e.type==="out")return;let n=t.def,r=n.kind==="grenade",a=n.kind==="seeker",o=r?"grenade":a?"seeker":"rocket",l=null,c=null,h=i.clone();if(e.type==="block"&&e.block?l=e.block.key:e.type==="barrel"&&e.barrel?h.set(e.barrel.x,e.barrel.y+.68,e.barrel.z):e.type==="car"&&e.car?(c=e.car.id,h.copy(e.car.pos)):e.type==="enemy"&&e.enemy?h.copy(e.enemy.pos):e.type==="water"&&this.fx.waterSplash(h,r?1.15:1.5),this.detonate(h,{radius:n.blastRadius,damage:n.blastDamage,directKey:l,directCarId:c,directBonus:n.directBonus??0,selfDamage:n.selfDamage??0,source:o}),r&&n.cluster){let u=n.cluster,d=Math.random()*Math.PI*2;for(let f=0;f<u.count;f++){let p=d+f/u.count*Math.PI*2,y=h.clone();y.x+=Math.cos(p)*u.offset,y.z+=Math.sin(p)*u.offset,y.y=Math.max(.55,h.y*.75+.5),this.delayedBlasts.push({delay:u.delay*(f+1),pos:y,spec:{radius:u.radius,damage:u.damage,directKey:null,directCarId:null,directBonus:0,selfDamage:0,source:"grenade",cluster:!0}})}}}onProjectileBounce(t,e,i){this.fx&&Math.random()<.8&&this.fx.dustPuff(t,.55),i>3&&this.audio.land(Math.min(.45,i/20))}detonateBarrel(t){if(!t||t.dead)return;this.world.killBarrel(t);let e=new L(t.x,t.y+.64,t.z);this.detonate(e,{radius:Me.blastRadius,damage:Me.blastDamage,directKey:null,directCarId:null,directBonus:0,selfDamage:Me.selfDamage,source:"barrel"})}detonateCar(t){if(!t||!t.alive)return;let e=t.pos.clone();this.world.cars.kill(t),this.detonate(e,{radius:Ki.blastRadius,damage:Ki.blastDamage,directKey:null,directCarId:null,directBonus:0,selfDamage:Ki.selfDamage,source:"car"})}onEnemyKilled(t){this.score+=t.score,this.hud.toast({site:`${t.spec.name||"HOSTILE"} DOWN`,sub:t.ground?"ASSAULT WALKER NEUTRALIZED":"ROGUE DRONE NEUTRALIZED",points:t.score}),this.hud.hitmarker(!0)}onEnemySpawnWarning(t,e){let i=ze.types[t];if(!i)return;let n=e.x-this.player.pos.x,r=e.z-this.player.pos.z,a=Math.round(Math.hypot(n,r)),o;Math.abs(r)>Math.abs(n)?o=r<0?"NORTH":"SOUTH":o=n<0?"WEST":"EAST",this.hud.toast({site:`\u26A0 ${i.name} INBOUND`,sub:[{text:`SPAWN SIGNAL \xB7 ${a}m ${o} \xB7 ${i.ground?"GROUND UNIT":"AERIAL UNIT"}`}],points:null})}hurtPlayer(t,e,i=4,n=.5){if(this.state!=="playing"||t<=0)return;let r=this.player.pos,a=r.x-e.x,o=r.z-e.z,l=Math.hypot(a,o)||1;a/=l,o/=l;let c=this.player.damage(t,a*i,o*i,1.2+i*.25);this.player.addShake(Math.min(.55,.1+t*.016)),this.damageFlash=Math.min(1,this.damageFlash+n),this.screenFlash=Math.max(this.screenFlash,n*.35),this.hud.healthHit(),this.audio.hurt(),c&&this.beginDeath()}enemyExplode(t,e={}){let i=e.radius??3,n=this.state==="playing",r=this.world.applyExplosion(t,i,e.blockDamage??60,{});(r.armed>0||r.carsArmed>0)&&this.audio.armBarrel();let a=this.camera.position.distanceTo(t),o=e.death?.82:.76;this.fx.explosion(t,i*.92,{power:o}),this.audio.explosion(a,e.death?.82:.7);let l=qn(1-a/28,0,1);if(this.player.addShake(Math.max(l*.55,Math.min(.55,r.collapsed/130))),e.playerDamage>0&&this.state==="playing"){nr.set(this.player.pos.x,this.player.pos.y+1,this.player.pos.z);let c=nr.distanceTo(t),h=Math.pow(Math.max(0,1-c/(i*1.1)),1.3),u=e.playerDamage*h;u>.6&&this.hurtPlayer(u,t,2.2+h*3.2,.28+h*.45)}}detonate(t,e){let i=this.state==="playing",n=e.source==="barrel",r=e.source==="car",a=e.source==="grenade",o=e.source==="seeker",l=!!e.cluster,c=this.world.applyExplosion(t,e.radius,e.damage,{directKey:e.directKey||null,directCarId:e.directCarId||null,directBonus:e.directBonus??0,barrelBoom:n});n&&(c.baseScore+=Me.score,c.sites["FUEL DRUM"]=(c.sites["FUEL DRUM"]||0)+1),r&&(c.baseScore+=Ki.score,c.sites.VEHICLE=(c.sites.VEHICLE||0)+1),(c.armed>0||c.carsArmed>0)&&this.audio.armBarrel();let h=this.enemies.applyExplosion(t,e.radius,e.damage,r?.9:1);if(c.destroyedCount>0||n||r){this.chainTimer>0?this.chainCount=Math.min(ls,Math.max(1,this.chainCount)+1):this.chainCount=1,this.chainTimer=Qr,this.chainCount>this.maxChain&&(this.maxChain=this.chainCount);let _=Math.min(ls,this.chainCount),w=c.baseScore*_;this.score+=w;let v=this._topSite(c.sites);n?c.destroyedCount===0?v="FUEL DRUM":c.sites["FUEL DRUM"]>=2?v="FUEL DRUM CHAIN":v=`${v||"FUEL DRUM"} \xB7 DRUM CHAIN`:r&&(c.destroyedCount===0?v="VEHICLE":v=`${v||"VEHICLE"} \xB7 VEHICLE BLAST`);let T=[];c.destroyedCount>0&&T.push(`${c.destroyedCount} BLOCK${c.destroyedCount===1?"":"S"} DOWN`),c.collapsed>0&&T.push(`${c.collapsed} COLLAPSED`),c.armed>0&&T.push(`${c.armed} DRUM${c.armed===1?"":"S"} ARMED`),c.carsArmed>0&&T.push(`${c.carsArmed} VEHICLE${c.carsArmed===1?"":"S"} COOKING`),r&&T.push("VEHICLE DETONATED");let S=[];T.length&&S.push({text:T.join(" \xB7 ")}),_>1&&S.push({text:`${T.length?" \xB7 ":""}CHAIN \xD7${_}`,hot:!0}),l||this.hud.toast({site:v||"BLAST",sub:S,points:w})}let d=l?.98:r?1.16:n?1.07:a?1.28:o?1.05:1,f=l?.98:r?1.07:n?1.03:a?1.16:1;this.fx.explosion(t,e.radius*f,{power:d});let p=this.camera.position.distanceTo(t),y=qn(1-p/30,0,1),m=Math.min(.95,c.collapsed/95),g=r?.98:n||a?.92:o?.78:.76;if(this.player.addShake(Math.max(y*g,m)),this.screenFlash=Math.max(this.screenFlash,qn(1-p/18,0,1)*(l?.38:.52)),this.audio.explosion(p,l?.92:r?1.16:n?1.08:a?1.18:o?1.03:1),l||(c.destroyedCount>0||h.kills>0?this.hud.hitmarker(!0):(c.directHit||c.directCarHit)&&this.hud.hitmarker(!1)),this.state==="playing"&&e.selfDamage>0){nr.set(this.player.pos.x,this.player.pos.y+1,this.player.pos.z);let _=nr.distanceTo(t),w=e.radius*.9,v=Math.pow(Math.max(0,1-_/w),1.25);if(v>.02){let T=e.selfDamage*v,S=nr.x-t.x,x=nr.z-t.z,M=Math.hypot(S,x)||1;S/=M,x/=M;let I=Ae.maxSelfKnockback*v+2.4,A=this.player.damage(T,S*I,x*I,3.4+4.6*v);if(this.damageFlash=Math.min(1,this.damageFlash+.32+v*.78),this.screenFlash=Math.max(this.screenFlash,v*.45),this.hud.healthHit(),v>.2&&this.audio.hurt(),A){this.beginDeath();return}}}}_topSite(t){let e=null,i=0;for(let[n,r]of Object.entries(t))n==="FUEL DRUM"||n==="VEHICLE"||r>i&&(e=n,i=r);return e}beginClear(){this.state==="playing"&&(this.state="cleared",this.clearTimer=0,this.finishTime=this.elapsed,this.player.aiming=!1,this.input.reset(),this.hud.setFallbackHint(!1))}beginDeath(){this.state==="playing"&&(this.state="dying",this.deathTimer=.7,this.finishTime=this.elapsed,this.player.aiming=!1,this.player.dead=!0,this.input.reset(),this.hud.setFallbackHint(!1))}rankFor(t,e){return t<=300&&e>=45?"S":t<=480?"A":t<=720?"B":"C"}showVictory(){if(this.state!=="cleared")return;this.state="victory",this._releasePointerLock(),this.input.reset(),this.hud.setFallbackHint(!1);let t=this.rankFor(this.finishTime,this.player.health),e=!this.best||this.score>this.best.score;e&&(this.best={score:Math.round(this.score),time:Math.round(this.finishTime*10)/10,chain:this.maxChain,rank:t,health:Math.round(this.player.health)},this.saveBest(this.best),this.hud.setBest(this.best)),this.hud.openVictory({score:this.score,time:this.finishTime,chain:this.maxChain,destroyed:this.world.destroyedCount,rank:t,rankLabel:ty[t],isNewBest:e}),this.hud.setState("victory"),this.audio.win()}showDefeat(){this.state==="dying"&&(this.state="defeat",this._releasePointerLock(),this.input.reset(),this.hud.setFallbackHint(!1),this.hud.openDefeat({score:this.score,time:this.finishTime,progress:this.getRouteInfo().progress,chain:this.maxChain}),this.hud.setState("defeat"),this.audio.lose())}_frame(){requestAnimationFrame(this._frame);let t=performance.now(),e=(t-this.lastTs)/1e3;if(this.lastTs=t,(!Number.isFinite(e)||e<0)&&(e=0),e=Math.min(e,.05),this.input.wasPressed("KeyM")){let i=this.audio.toggleMute();["playing","cleared","dying"].includes(this.state)&&this.hud.toast({site:i?"AUDIO MUTED":"AUDIO ON",sub:i?"PRESS M TO BRING THE NOISE BACK":"TURN IT UP",points:null})}this.input.wasPressed("Escape")&&this.state==="playing"&&this.pauseRun(),this.state==="playing"||this.state==="cleared"||this.state==="dying"?this.stepSimulation(e):this.state==="menu"&&this.updateMenu(e),this.world.sky&&this.world.sky.position.copy(this.camera.position),this.renderer.render(this.scene,this.camera),this.input.endFrame()}stepSimulation(t){let e=this.state==="playing",i=this.input,n=this.player;e&&(this.elapsed+=t,this.chainTimer>0&&(this.chainTimer-=t,this.chainTimer<=0&&(this.chainTimer=0,this.chainCount=0)));let r=0,a=0;if(e){if(this.locked){r=i.mouseDX,a=i.mouseDY;let u=Ae.mouseSensitivity*(this.camera.fov/Ae.fovHip);(r!==0||a!==0)&&n.applyLook(r,a,u)}else if(this.fallback){let u=(i.isDown("ArrowRight")?1:0)-(i.isDown("ArrowLeft")?1:0),d=(i.isDown("ArrowDown")?1:0)-(i.isDown("ArrowUp")?1:0);(u!==0||d!==0)&&(n.addLook(-u*2.15*t,-d*1.55*t),r=u*12,a=d*9)}n.aiming=!!i.right}else n.aiming=!1;if(e){i.wasPressed("Digit1")?this.selectWeapon("rocket"):i.wasPressed("Digit2")?this.selectWeapon("nailer"):i.wasPressed("Digit3")?this.selectWeapon("grenade"):i.wasPressed("Digit4")?this.selectWeapon("seeker"):i.wasPressed("Digit5")?this.selectWeapon("laser"):i.wasPressed("KeyQ")&&this.cycleWeapon(1),i.wheel!==0&&this.cycleWeapon(i.wheel>0?1:-1),i.wasPressed("KeyR")&&this.tryReload();let u=this.launcher.def.kind,d=u==="hitscan"||u==="laser",f=!1;this.locked?f=d?i.left:i.leftPressed:f=d?i.left||i.isDown("KeyF")||i.wasPressed("KeyF"):i.leftPressed||i.wasPressed("KeyF"),f&&this.tryFire()}if(n.update(t,i,e),this.world.updateChunks(n.pos.z),this.world.updateShadowFocus(n.pos.x,n.pos.z),this.state==="playing"){let u=this.world.target;this.world.chunks.has(u.chunk)&&Math.hypot(n.pos.x-u.x,n.pos.z-u.z)<=u.radius&&n.pos.y>-.5&&n.pos.y<4.5&&(u.reached=!0,this.hud.toast({site:"EXTRACTION REACHED",sub:[{text:"ROUTE COMPLETE \xB7 OBJECTIVE SECURED"}],points:null}),this.beginClear())}let o=e?n.aiming?this.launcher.def.fovAim:n.sprinting&&n.speed2d>4.2?Ae.fovSprint:Ae.fovHip:Ae.fovHip,l=1-Math.exp(-(n.aiming?18:9)*t);this.fov+=(o-this.fov)*l,Math.abs(this.camera.fov-this.fov)>.001&&(this.camera.fov=this.fov,this.camera.updateProjectionMatrix()),this.launcher.update(t,{aiming:n.aiming,lookDX:r,lookDY:a,bobAmp:n.bobAmp,bobPhase:n.bobPhase,moving:n.moving,grounded:n.grounded,sprinting:n.sprinting}),this.rockets.update(t,this);for(let u=this.delayedBlasts.length-1;u>=0;u--){let d=this.delayedBlasts[u];d.delay-=t,d.delay<=0&&(this.delayedBlasts.splice(u,1),this.detonate(d.pos,d.spec))}this.world.update(t),this._updateLaserBeam(t);for(let u of this.world.barrels)u.dead||!u.armed||(u.fuse-=t,u.fuse<=0&&this.detonateBarrel(u));for(let u of this.world.cars.list)!u.alive||!u.armed||(u.fuse-=t,u.fuse<=0&&this.detonateCar(u));this.enemies.update(t),this.fx.update(t,this.camera,this.bufferHeight),this.damageFlash=Math.max(0,this.damageFlash-t*2),this.screenFlash=Math.max(0,this.screenFlash-t*4.6);let c=0;this.state!=="victory"&&this.state!=="defeat"&&n.health<35&&(c=(1-n.health/35)*(.22+.11*Math.sin(this.elapsed*6.4+n.time*2)));let h=qn(Math.max(this.damageFlash,c)+(this.damageFlash>.05?.06:0),0,1);this.hud.setOverlayFx(h,this.screenFlash),this.state==="cleared"?(this.clearTimer+=t,this.clearTimer>=1.9&&this.showVictory()):this.state==="dying"&&(this.deathTimer-=t,this.deathTimer<=0&&this.showDefeat()),this.hud.update(this)}updateMenu(t){this.menuTime+=t;let e=.5+Math.sin(this.menuTime*.055)*.2,i=93;this.camera.position.set(Math.sin(e)*i,31+Math.sin(this.menuTime*.09)*1.8,Math.cos(e)*i+4),this.camera.fov=55,this.camera.updateProjectionMatrix(),this.camera.lookAt(-1.5,15.5,-14),this.launcher.setVisible(!1),this.world.updateShadowFocus&&this.world.updateShadowFocus(0,-2),this.world.time+=t,this.world.skyMat&&(this.world.skyMat.uniforms.uTime.value=this.world.time),this.world.waterTex&&(this.world.waterTex.offset.x=(this.world.waterTex.offset.x+t*.008)%1,this.world.waterTex.offset.y=Math.sin(this.world.time*.25)*.02),this.world.barrelMats.beacon.emissiveIntensity=1.6+Math.sin(this.world.time*2.6)*.3,this.fx.update(t,this.camera,this.bufferHeight)}debugStart(){this._clearLockTimeout(),this.resetRun(),this.state="starting",this.enterPlaying(!1)}debugExplode(t,e,i,n={}){let r=new L(t,e,i),a={radius:n.radius??Ae.blastRadius,damage:n.damage??Ae.blastDamage,directKey:n.directKey??null,directCarId:n.directCarId??null,directBonus:n.directBonus??0,selfDamage:n.selfDamage??0,source:n.source??"rocket"};return this.detonate(r,a),this.getDebugState()}debugExplodeAhead(t=9){this.camera.updateMatrixWorld(!0),this.camera.getWorldDirection(xi);let e=this.camera.position.clone().addScaledVector(xi,t);return this.debugExplode(e.x,Math.max(.4,e.y),e.z,{selfDamage:0})}debugEnemyExplode(t,e,i,n={}){return this.enemyExplode(new L(t,e,i),n),this.getDebugState()}getDebugState(){let t=this.getRouteInfo();return{state:this.state,district:t.district,chunk:t.chunk,routeProgress:t.progress,targetDistance:t.dist,targetReached:this.world.target.reached,loadedChunks:[...this.world.chunks.keys()].sort(),pendingSpawns:this.enemies.pending.length,beamVisible:this.beamCore.visible,destroyedTotal:this.world.destroyedCount,regenDelay:this.player.regenDelay,regenerating:!!this.player.regenerating,locked:this.locked,fallback:this.fallback,score:this.score,elapsed:this.elapsed,finishTime:this.finishTime,blocksRemaining:this.world.blocks.size,totalBlocks:this.world.totalBlocks,destroyed:this.world.destroyedCount,progress:this.world.progress,chainCount:this.chainCount,chainTimer:this.chainTimer,maxChain:this.maxChain,health:this.player.health,weapon:this.launcher.current,ammo:this.launcher.ammo,magSize:this.launcher.def.magSize,reloading:this.launcher.reloading,cooldown:this.launcher.cooldown,player:{x:this.player.pos.x,y:this.player.pos.y,z:this.player.pos.z,yaw:this.player.yaw,pitch:this.player.pitch},barrelsAlive:this.world.barrels.filter(e=>!e.dead).length,barrelsArmed:this.world.barrels.filter(e=>e.armed&&!e.dead).length,carsAlive:this.world.cars.list.filter(e=>e.alive).length,carsArmed:this.world.cars.list.filter(e=>e.alive&&e.armed).length,enemiesAlive:this.enemies.count,enemyProjectiles:this.enemies.projectiles.length,falling:this.world.falling.length,rockets:this.rockets.rockets.length,best:this.best}}_installDebugApi(){let t=this;window.__BREAKPOINT__={game:t,start:()=>t.debugStart(),fire:()=>t.tryFire(),reload:()=>t.tryReload(),selectWeapon:e=>{let i=t.launcher.select(e);return i&&t.audio.weaponSwitch(),i},explodeAt:(e,i,n,r)=>t.debugExplode(e,i,n,r),explodeAhead:(e,i)=>t.debugExplodeAhead(e??9,i),enemyExplodeAt:(e,i,n,r)=>t.debugEnemyExplode(e,i,n,r),spawnEnemy:(e="scout",i=null,n=null,r=null)=>{let a=null;if(i!==null&&r!==null){let l=t.world.groundHeightAt(i,r),c=ze.types[e]||ze.types.scout;a={x:i,y:n!==null?n:l+(c.ground?c.centerH:c.hover),z:r,groundY:l}}let o=t.enemies._spawnEnemy(e,a);return o?(o.spawning=!1,o.spawnT=1,o.root.scale.setScalar(o.spec.scale),o.id):null},hurt:e=>t.hurtPlayer(e,new L(t.player.pos.x,t.player.pos.y,t.player.pos.z-1),2,.5),queueSpawn:(e="scout")=>{let i=t.enemies._pickSpawn(e);return i?(t.enemies._queueSpawn(e,i,1),i):null},setPlayer:(e,i,n=0,r=0,a=null)=>{t.world.updateChunks(i);let o=a??t.world.groundHeightAt(e,i);t.player.pos.set(e,o,i),t.player.vel.set(0,0,0),t.player.yaw=n,t.player.pitch=r,t.player.grounded=!0,t.player.wasInWater=!1,t.player.syncCamera()},forceWin:()=>{t.beginClear()},forceLose:()=>{t.hurtPlayer(999,new L(t.player.pos.x,t.player.pos.y,t.player.pos.z-1),0,.6)},state:()=>t.getDebugState(),enemies:()=>t.enemies,world:t.world,fx:t.fx,carSystem:t.world.cars,integrity:()=>t.world.integrityCheck()}}};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",()=>new Rl):new Rl;})();
