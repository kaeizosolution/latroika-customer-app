import {
    responsiveHeight as hp,
    responsiveWidth as wp,
    responsiveFontSize as rfp,
} from 'react-native-responsive-dimensions'

const fp = value => rfp((Number(value) || 0) * 1.1)

export {hp, wp, fp}