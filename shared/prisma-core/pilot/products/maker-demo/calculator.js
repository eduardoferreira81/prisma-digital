function calculate(qty,price,unitCost,fee,fixed){
  return {sales:qty*price,profit:qty*(price-unitCost-fee)-fixed};
}
