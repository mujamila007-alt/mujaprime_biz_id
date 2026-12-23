export function onRequest({request}) {
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 if(request.method!=="GET")return Response.json({ok:false,code:"METHOD_NOT_ALLOWED"},{status:405,headers});
 return Response.json({ok:true,mode:"temporary_recovery",catalogReady:false,customerDataReady:false,checkoutEnabled:false,paymentsEnabled:false,registrationEnabled:false,balanceAvailable:false,pointsAvailable:false,historyAvailable:false,sourceMigrationVerified:false},{headers});
}
