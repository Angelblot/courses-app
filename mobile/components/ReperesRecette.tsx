import {View} from 'react-native';
import {Text} from './design/Text';
import {ds} from './design';
import {colors} from '../lib/theme';
import {reperesRecette} from '../lib/recettes-affichage';

export function ReperesRecette({prep,cuisson,kcal}:{
  prep?:number|null;cuisson?:number|null;kcal?:number|null;
}){
  const values=reperesRecette(prep,cuisson,kcal);
  if(!values.length)return null;
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>
    {values.map(({icone,texte})=><View key={icone} accessible accessibilityLabel={texte}
      style={{flex:1,minWidth:88,alignItems:'center',backgroundColor:colors.surface,borderRadius:13,padding:7}}>
      <Text style={ds.name}>{texte.replace(/^(Prépa |Cuisson )/,'').replace(' / pers.','').replace('Sans cuisson','Aucune')}</Text>
      <Text style={[ds.detail,{fontSize:12,marginTop:1}]}>{icone==='clock'?'Préparation':icone==='thermometer'?'Cuisson':'Par pers.'}</Text>
    </View>)}
  </View>;
}
