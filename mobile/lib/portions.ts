// Ne jamais réutiliser l'arrondi affiché comme base du changement suivant.
export function totalForPeople(input:string,people:number){
  const value=Number(input.replace(',','.'));
  if(!input.trim()||!Number.isFinite(value))return input;
  return String(Number((value*people).toPrecision(12))).replace('.',',');
}
export function perPerson(input:string,people:number){
  return String(Number(input.replace(',','.'))/people);
}
