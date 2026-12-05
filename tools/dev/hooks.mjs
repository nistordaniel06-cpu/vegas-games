export async function resolve(specifier,context,next){
 if(specifier==='@vercel/blob')return {url:new URL('./blob-mock.mjs',import.meta.url).href,shortCircuit:true};
 if(specifier==='web-push')return {url:new URL('../../node_modules/web-push/src/index.js',import.meta.url).href,shortCircuit:true};
 return next(specifier,context);
}
