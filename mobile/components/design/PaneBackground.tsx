import {View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useLayout} from './index';
import {colors} from '../../lib/theme';

// La couleur couvre les marges système. Les commandes restent dans la zone sûre.
export function PaneBackground({standalone=false}:{standalone?:boolean}){
  const {panes,pad}=useLayout();
  const {left}=useSafeAreaInsets();
  if(!panes)return null;
  return <View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,right:0,
    left:left+panes.first+(standalone&&pad?54:0),backgroundColor:colors.pane}}/>;
}
