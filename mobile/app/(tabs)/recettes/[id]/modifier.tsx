import {useLocalSearchParams} from 'expo-router';
import {RecipeEditor} from '../../../../components/RecipeEditor';
export default function ModifierRecette(){
  const {id}=useLocalSearchParams<{id:string}>();
  return <RecipeEditor id={id}/>;
}
