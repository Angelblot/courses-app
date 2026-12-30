import {Redirect} from 'expo-router';
// Ancienne adresse, encore ouverte par le widget de la cuisine : toujours la liste du foyer.
export default function AncienneCuisine(){return <Redirect href="/ma-liste?liste=main"/>;}
