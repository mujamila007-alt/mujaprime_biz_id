import {OAuth2Client} from 'google-auth-library'
import {googleVerifier as contract} from './google-contract.mjs'
const client=new OAuth2Client()
export function googleVerifier(verifier=client){return contract(verifier)}
export default {fetch:googleVerifier()}
