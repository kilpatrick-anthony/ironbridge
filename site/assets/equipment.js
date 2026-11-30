const equipmentList = document.querySelector('.equipment-list');
const equipmentControls = document.querySelector('.equipment-controls');
const [previousEquipment, nextEquipment] = equipmentControls.querySelectorAll('button');

function updateEquipmentControls() {
  const maxScroll = equipmentList.scrollWidth - equipmentList.clientWidth;
  previousEquipment.setAttribute('aria-disabled', String(equipmentList.scrollLeft <= 1));
  nextEquipment.setAttribute('aria-disabled', String(equipmentList.scrollLeft >= maxScroll - 1));
}

previousEquipment.addEventListener('click', () => equipmentList.scrollBy(-equipmentList.clientWidth, 0));
nextEquipment.addEventListener('click', () => equipmentList.scrollBy(equipmentList.clientWidth, 0));
equipmentList.addEventListener('scroll', updateEquipmentControls, { passive: true });
new ResizeObserver(updateEquipmentControls).observe(equipmentList);
updateEquipmentControls();
equipmentControls.hidden = false;
